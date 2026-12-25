/**
 * Decides which company workspace a request belongs to and what the person may see.
 *
 * The browser may NAME a company (X-Company-Id), but it is only used after finding an
 * active membership for the logged-in user. Roles and departments always come from
 * that membership in the database.
 */
import Company from '../models/Company.js';
import Membership from '../models/Membership.js';
import { permissionsFor } from '../services/accessService.js';
import { AppError } from '../utils/AppError.js';
import { isId } from '../validators/validate.js';

export async function workspace(req, _res, next) {
  const requested = req.headers['x-company-id'];
  const memberships = await Membership.find({ userId: req.user._id });
  if (!memberships.length) throw new AppError(403, 'You are not a member of a company workspace yet');

  let membership;
  if (requested) {
    membership = isId(requested) && memberships.find((m) => String(m.companyId) === requested);
    if (!membership) throw new AppError(403, 'You do not have access to this company workspace');
  } else {
    const active = memberships.filter((m) => m.status === 'active');
    if (active.length > 1) throw new AppError(400, 'Choose a company workspace');
    membership = active[0] ?? memberships[0];
  }
  if (membership.status !== 'active') throw new AppError(403, 'Your company membership is inactive');

  const company = await Company.findById(membership.companyId);
  if (!company || company.status !== 'active') throw new AppError(403, 'This company workspace is suspended');

  // null means every department of this company.
  const departmentIds = membership.role === 'Company Admin' ? null : membership.departmentIds;
  const tenant = { companyId: company._id, ...(departmentIds && { departmentId: { $in: departmentIds } }) };

  req.ws = {
    company,
    membership,
    role: membership.role,
    companyId: company._id,
    departmentIds,
    permissions: permissionsFor(membership.role),
    /** Add this to EVERY query on company records. */
    scope: (extra = {}) => ({ ...extra, ...tenant }),
  };
  next();
}

export const requirePermission = (permission, message = 'You do not have permission to do this') =>
  (req, _res, next) => next(req.ws.permissions.includes(permission) ? undefined : new AppError(403, message));

/** Viewers are read-only: block every changing request. */
export const readOnlyForViewers = (req, _res, next) =>
  next(req.method === 'GET' || req.ws.permissions.includes('records:write')
    ? undefined
    : new AppError(403, 'Your role can view records but not change them'));
