/** Company settings, departments and members. Everything here is within req.ws. */
import Company from '../models/Company.js';
import Department from '../models/Department.js';
import Handover from '../models/Handover.js';
import Incident from '../models/Incident.js';
import Membership from '../models/Membership.js';
import User from '../models/User.js';
import Task from '../models/Task.js';
import { canAccess } from '../services/accessService.js';
import { createCompany, membershipsOf, newJoinCode, normalize } from '../services/companyService.js';
import { gateSummary } from '../services/gateService.js';
import { assess } from '../services/readinessService.js';
import { AppError } from '../utils/AppError.js';

/** An existing account starts a company of its own. */
export async function createWorkspace(req, res) {
  const company = await createCompany(req.user, req.body);
  res.status(201).json({ success: true, data: { companyId: company.id, memberships: await membershipsOf(req.user._id) } });
}

export async function current(req, res) {
  const { company, role, permissions, departmentIds } = req.ws;
  const departments = await Department.find({
    companyId: company._id, status: 'active', ...(departmentIds && { _id: { $in: departmentIds } }),
  }).sort({ name: 1 }).select('name description');
  res.json({
    success: true,
    data: {
      company: {
        _id: company.id, name: company.name, emailDomain: company.emailDomain, industry: company.industry,
        companySize: company.companySize, country: company.country,
        ...(permissions.includes('company:manage') && { joinCode: company.joinCode }),
      },
      role, permissions, departments,
    },
  });
}

export async function updateCompany(req, res) {
  await Company.updateOne({ _id: req.ws.companyId }, { $set: req.body }, { runValidators: true });
  res.json({ success: true, data: null });
}

export async function rotateJoinCode(req, res) {
  const joinCode = newJoinCode();
  await Company.updateOne({ _id: req.ws.companyId }, { $set: { joinCode } });
  res.json({ success: true, data: { joinCode } });
}

/** Departments the person may see, each with live figures. */
export async function listDepartments(req, res) {
  const { companyId, departmentIds } = req.ws;
  const departments = await Department.find({ companyId, ...(departmentIds && { _id: { $in: departmentIds } }) }).sort({ name: 1 });
  const members = await Membership.find({ companyId, status: 'active' }).populate('userId', 'name');

  const data = await Promise.all(departments.map(async (department) => {
    const here = { companyId, departmentId: department._id };
    const inDepartment = members.filter((m) => m.departmentIds.some((id) => String(id) === department.id));
    const [openIncidents, pendingTasks, activeHandovers, drafts] = await Promise.all([
      Incident.countDocuments({ ...here, status: { $ne: 'Resolved' } }),
      Task.countDocuments({ ...here, status: { $ne: 'Completed' } }),
      Handover.countDocuments({ ...here, status: 'submitted', acknowledgementStatus: { $ne: 'Acknowledged' } }),
      Handover.find({ ...here, status: 'draft' }),
    ]);
    const scores = await Promise.all(drafts.map(async (d) => (await assess(d)).score));
    return {
      _id: department.id,
      name: department.name,
      description: department.description,
      status: department.status,
      managers: inDepartment.filter((m) => m.role === 'Department Manager').map((m) => m.userId?.name),
      memberCount: inDepartment.length,
      openIncidents,
      pendingTasks,
      activeHandovers,
      // Lowest score among open drafts; null when nothing is being prepared.
      readiness: scores.length ? Math.min(...scores) : null,
    };
  }));
  res.json({ success: true, data });
}

export async function createDepartment(req, res) {
  const { name, description = '' } = req.body;
  const department = await Department.create({
    companyId: req.ws.companyId, name, normalizedName: normalize(name), description, createdBy: req.user._id,
  });
  res.status(201).json({ success: true, data: department });
}

export async function updateDepartment(req, res) {
  const department = await Department.findOne({ _id: req.params.id, companyId: req.ws.companyId });
  if (!department) throw new AppError(404, 'Department not found');
  const { name, description } = req.body;
  if (name) Object.assign(department, { name, normalizedName: normalize(name) });
  if (description !== undefined) department.description = description;
  await department.save();
  res.json({ success: true, data: department });
}

/** People the requester may see: admins see everyone, others their departments and the admins. */
export async function listMembers(req, res) {
  const { companyId, departmentIds, permissions } = req.ws;
  const manages = permissions.includes('members:manage');
  const filter = { companyId, ...(!manages && { status: 'active' }) };
  if (departmentIds) filter.$or = [{ departmentIds: { $in: departmentIds } }, { role: 'Company Admin' }];
  const rows = await Membership.find(filter).populate('userId', 'name email status').populate('departmentIds', 'name');
  const data = rows
    .filter((m) => m.userId)
    .map((m) => ({
      _id: String(m.userId._id),
      membershipId: m.id,
      name: m.userId.name,
      email: m.userId.email,
      role: m.role,
      occupation: m.occupation,
      status: m.userId.status === 'suspended' ? 'suspended' : m.status,
      departments: m.departmentIds.filter((d) => canAccess(req.ws, d._id)).map((d) => ({ _id: String(d._id), name: d.name })),
      joinedAt: m.createdAt,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  res.json({ success: true, data });
}

export async function updateMember(req, res) {
  const member = await Membership.findOne({ _id: req.params.id, companyId: req.ws.companyId });
  if (!member) throw new AppError(404, 'Member not found');
  if (String(member.userId) === req.user.id) throw new AppError(403, 'You cannot change your own role or access');
  const { role, departmentIds, status } = req.body;
  if (departmentIds) {
    const owned = await Department.find({ _id: { $in: departmentIds }, companyId: req.ws.companyId }).select('status');
    if (owned.length !== departmentIds.length) throw new AppError(400, 'Choose departments of this company');
    const had = new Set(member.departmentIds.map(String));
    if (owned.some((d) => d.status !== 'active' && !had.has(d.id))) {
      throw new AppError(400, 'Nobody can be added to an archived department');
    }
    member.departmentIds = departmentIds;
  }
  if (role) member.role = role;
  if (status === 'active' && !(await User.exists({ _id: member.userId, status: 'active' }))) {
    throw new AppError(409, 'That account is suspended and cannot be reactivated here');
  }
  if (status) member.status = status;
  if (member.role !== 'Company Admin' && !member.departmentIds.length) {
    throw new AppError(400, 'This role needs at least one department');
  }
  await member.save();
  res.json({ success: true, data: null });
}

export async function readinessOverview(req, res) {
  res.json({ success: true, data: await gateSummary(req) });
}
