/** The one place that says what each role may do and who may own work. */
import Company from '../models/Company.js';
import Department from '../models/Department.js';
import Membership from '../models/Membership.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const PERMISSIONS = {
  'Company Admin': ['records:write', 'records:moderate', 'departments:manage', 'members:manage', 'invitations:manage', 'joinRequests:review', 'company:manage'],
  'Department Manager': ['records:write', 'records:moderate', 'invitations:manage'],
  Engineer: ['records:write'],
  Viewer: [],
};

export const permissionsFor = (role) => PERMISSIONS[role] ?? [];

export const canAccess = (ws, departmentId) =>
  !ws.departmentIds || ws.departmentIds.some((id) => String(id) === String(departmentId));

export const isActiveDepartment = async (companyId, departmentId) =>
  Boolean(await Department.exists({ _id: departmentId, companyId, status: 'active' }));

/**
 * Whether a user may own or receive work in a department of a company. All of these must
 * hold: active company, active department, active account, active membership, a role
 * that can do work, and access to that department.
 */
export async function isEligible(companyId, departmentId, userId) {
  const [company, department, account, member] = await Promise.all([
    Company.exists({ _id: companyId, status: 'active' }),
    isActiveDepartment(companyId, departmentId),
    User.exists({ _id: userId, status: 'active' }),
    Membership.findOne({ companyId, userId, status: 'active' }).lean(),
  ]);
  if (!company || !department || !account || !member || member.role === 'Viewer') return false;
  return member.role === 'Company Admin' || member.departmentIds.some((id) => String(id) === String(departmentId));
}

/** The department for a new record: checked if named, otherwise the only possible one. */
export async function resolveDepartment(ws, requested) {
  const filter = { companyId: ws.companyId, status: 'active' };
  if (requested) {
    const found = await Department.findOne({ ...filter, _id: requested });
    if (!found || !canAccess(ws, found._id)) throw new AppError(403, 'You do not have permission to use this department');
    return found._id;
  }
  if (ws.departmentIds) filter._id = { $in: ws.departmentIds };
  const options = await Department.find(filter).limit(2).select('_id');
  if (!options.length) throw new AppError(403, 'You are not assigned to a department yet');
  if (options.length > 1) throw new AppError(400, 'Choose a department');
  return options[0]._id;
}
