/**
 * Invitations. The server keeps only a hash of the token. No email provider is
 * configured, so the inviter is given the link once and passes it on.
 */
import { createHash, randomBytes } from 'node:crypto';
import Company from '../models/Company.js';
import Department from '../models/Department.js';
import Invitation from '../models/Invitation.js';
import Membership from '../models/Membership.js';
import User from '../models/User.js';
import { canAccess, isActiveDepartment } from '../services/accessService.js';
import { membershipsOf } from '../services/companyService.js';
import { AppError } from '../utils/AppError.js';
import { INVITATION_DAYS } from '../utils/constants.js';

const hash = (token) => createHash('sha256').update(token).digest('hex');

/** Managers invite engineers and viewers into their own departments only. */
function assertMayInvite(ws, role, departmentId) {
  if (ws.role === 'Company Admin') return;
  if (!departmentId || !canAccess(ws, departmentId)) throw new AppError(403, 'You do not have permission to manage this department');
  if (!['Engineer', 'Viewer'].includes(role)) throw new AppError(403, 'A department manager can invite engineers and viewers only');
}

export async function create(req, res) {
  const { email, role, departmentId = null } = req.body;
  assertMayInvite(req.ws, role, departmentId);
  if (role !== 'Company Admin' && !departmentId) throw new AppError(400, 'Choose a department for this role');
  if (departmentId && !(await Department.exists({ _id: departmentId, companyId: req.ws.companyId, status: 'active' }))) {
    throw new AppError(403, 'You do not have permission to manage this department');
  }
  const existing = await User.findOne({ email });
  if (existing && existing.status !== 'active') throw new AppError(409, 'That account is suspended');
  if (existing && (await Membership.exists({ userId: existing._id, companyId: req.ws.companyId }))) {
    throw new AppError(409, 'That person is already a member of this company');
  }
  const same = { companyId: req.ws.companyId, invitedEmail: email, status: 'pending' };
  await Invitation.updateMany({ ...same, expiresAt: { $lte: new Date() } }, { $set: { status: 'expired' } });
  if (await Invitation.exists(same)) throw new AppError(409, 'An invitation for this email is already waiting. Revoke it first');

  const token = randomBytes(32).toString('base64url');
  const invitation = await Invitation.create({
    companyId: req.ws.companyId,
    departmentId,
    invitedEmail: email,
    intendedRole: role,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + INVITATION_DAYS * 24 * 3600_000),
    invitedBy: req.user._id,
  });
  res.status(201).json({ success: true, data: { _id: invitation.id, token, expiresAt: invitation.expiresAt } });
}

/** A manager sees and withdraws only the kinds of invitation a manager could send. */
const visibleTo = (ws) => ({
  companyId: ws.companyId,
  ...(ws.departmentIds && { departmentId: { $in: ws.departmentIds }, intendedRole: { $in: ['Engineer', 'Viewer'] } }),
});

/** Whether the person who sent an invitation could still send it today. */
async function senderStillAllowed({ companyId, departmentId, intendedRole, invitedBy }) {
  const [account, member] = await Promise.all([
    User.exists({ _id: invitedBy, status: 'active' }),
    Membership.findOne({ companyId, userId: invitedBy, status: 'active' }).lean(),
  ]);
  if (!account || !member) return false;
  if (member.role === 'Company Admin') return true;
  return member.role === 'Department Manager' && ['Engineer', 'Viewer'].includes(intendedRole)
    && member.departmentIds.some((id) => String(id) === String(departmentId));
}

export async function list(req, res) {
  const rows = await Invitation.find(visibleTo(req.ws)).sort({ createdAt: -1 }).limit(100)
    .populate('departmentId', 'name').populate('invitedBy', 'name');
  const now = new Date();
  res.json({
    success: true,
    data: rows.map((i) => ({ ...i.toJSON(), tokenHash: undefined, status: i.status === 'pending' && i.expiresAt <= now ? 'expired' : i.status })),
  });
}

export async function revoke(req, res) {
  const invitation = await Invitation.findOneAndUpdate(
    { _id: req.params.id, ...visibleTo(req.ws), status: 'pending' },
    { $set: { status: 'revoked' } }
  );
  if (!invitation) throw new AppError(404, 'No pending invitation was found');
  res.json({ success: true, data: null });
}

/** Look up a token and explain clearly why it cannot be used. */
async function usable(token) {
  const invitation = await Invitation.findOne({ tokenHash: hash(token) });
  if (!invitation) throw new AppError(404, 'This invitation link is not valid');
  if (invitation.status === 'accepted') throw new AppError(410, 'This invitation has already been used');
  if (invitation.status === 'revoked') throw new AppError(410, 'This invitation has been withdrawn');
  if (invitation.status === 'expired' || invitation.expiresAt <= new Date()) throw new AppError(410, 'This invitation has expired');
  const closed = new AppError(410, 'This invitation is no longer valid. Ask for a new one');
  if (!(await Company.exists({ _id: invitation.companyId, status: 'active' }))) throw closed;
  if (invitation.departmentId && !(await isActiveDepartment(invitation.companyId, invitation.departmentId))) throw closed;
  if (!(await senderStillAllowed(invitation))) throw closed;
  return invitation;
}

export async function preview(req, res) {
  const invitation = await usable(req.body.token);
  const [company, department] = await Promise.all([
    Company.findById(invitation.companyId).select('name'),
    invitation.departmentId && Department.findById(invitation.departmentId).select('name'),
  ]);
  res.json({
    success: true,
    data: { companyName: company?.name, departmentName: department?.name ?? null, role: invitation.intendedRole, email: invitation.invitedEmail },
  });
}

/** Company, department and role come from the invitation, never from the request. */
export async function accept(req, res) {
  const invitation = await usable(req.body.token);
  if (invitation.invitedEmail !== req.user.email) throw new AppError(403, 'This invitation was sent to a different email address');
  if (await Membership.exists({ userId: req.user._id, companyId: invitation.companyId })) {
    throw new AppError(409, 'You are already a member of this company');
  }
  // Claimed atomically, so a link works once even if pressed twice.
  const claimed = await Invitation.findOneAndUpdate(
    { _id: invitation._id, status: 'pending' },
    { $set: { status: 'accepted', acceptedBy: req.user._id, acceptedAt: new Date() } }
  );
  if (!claimed) throw new AppError(410, 'This invitation has already been used');
  try {
    await Membership.create({
      userId: req.user._id,
      companyId: invitation.companyId,
      role: invitation.intendedRole,
      departmentIds: invitation.departmentId ? [invitation.departmentId] : [],
    });
  } catch (error) {
    await Invitation.updateOne({ _id: invitation._id }, { $set: { status: 'pending' }, $unset: { acceptedBy: 1, acceptedAt: 1 } });
    throw error;
  }
  res.json({ success: true, data: { companyId: String(invitation.companyId), memberships: await membershipsOf(req.user._id) } });
}
