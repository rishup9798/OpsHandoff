import Company from '../models/Company.js';
import Department from '../models/Department.js';
import JoinRequest from '../models/JoinRequest.js';
import Membership from '../models/Membership.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

async function companyByCode(code) {
  const company = await Company.findOne({ joinCode: code.toUpperCase(), status: 'active' });
  if (!company) throw new AppError(404, 'No workspace matches that code');
  return company;
}

export async function lookup(req, res) {
  const company = await companyByCode(req.body.code);
  const departments = await Department.find({ companyId: company._id, status: 'active' }).sort({ name: 1 }).select('name');
  res.json({ success: true, data: { companyName: company.name, departments } });
}

export async function create(req, res) {
  const company = await companyByCode(req.body.code);
  const { departmentId = null, reason = '' } = req.body;
  if (await Membership.exists({ userId: req.user._id, companyId: company._id })) {
    throw new AppError(409, 'You already have a membership in this company');
  }
  if (departmentId && !(await Department.exists({ _id: departmentId, companyId: company._id, status: 'active' }))) {
    throw new AppError(400, 'Choose a department of this company');
  }
  if (await JoinRequest.exists({ companyId: company._id, requestedBy: req.user._id, status: 'Pending' })) {
    throw new AppError(409, 'Your join request is awaiting approval');
  }
  await JoinRequest.create({ companyId: company._id, requestedDepartmentId: departmentId, requestedBy: req.user._id, reason });
  res.status(201).json({ success: true, data: null });
}

export async function mine(req, res) {
  const rows = await JoinRequest.find({ requestedBy: req.user._id }).sort({ createdAt: -1 }).limit(20)
    .populate('companyId', 'name').populate('requestedDepartmentId', 'name');
  res.json({
    success: true,
    data: rows.map((r) => ({
      _id: r.id, companyName: r.companyId?.name, departmentName: r.requestedDepartmentId?.name ?? null,
      status: r.status, rejectionReason: r.rejectionReason, createdAt: r.createdAt,
    })),
  });
}

export async function cancel(req, res) {
  const done = await JoinRequest.findOneAndUpdate(
    { _id: req.params.id, requestedBy: req.user._id, status: 'Pending' },
    { $set: { status: 'Cancelled' } }
  );
  if (!done) throw new AppError(404, 'No pending request was found');
  res.json({ success: true, data: null });
}

export async function list(req, res) {
  const rows = await JoinRequest.find({ companyId: req.ws.companyId }).sort({ createdAt: -1 }).limit(100)
    .populate('requestedBy', 'name email').populate('requestedDepartmentId', 'name').populate('reviewedBy', 'name');
  res.json({ success: true, data: rows });
}

export async function review(req, res) {
  const { decision, role = 'Engineer', departmentId, rejectionReason = '' } = req.body;
  const request = await JoinRequest.findOne({ _id: req.params.id, companyId: req.ws.companyId });
  if (!request) throw new AppError(404, 'Join request not found');
  if (request.status !== 'Pending') throw new AppError(409, 'This request has already been reviewed');

  const department = departmentId || request.requestedDepartmentId;
  if (decision === 'approve') {
    if (!(await User.exists({ _id: request.requestedBy, status: 'active' }))) {
      throw new AppError(409, 'That account is suspended and cannot be added');
    }
    if (role !== 'Company Admin' && !department) throw new AppError(400, 'Choose a department for this person');
    if (department && !(await Department.exists({ _id: department, companyId: req.ws.companyId, status: 'active' }))) {
      throw new AppError(400, 'Choose a department of this company');
    }
  }
  const claimed = await JoinRequest.findOneAndUpdate(
    { _id: request._id, status: 'Pending' },
    { $set: {
      status: decision === 'approve' ? 'Approved' : 'Rejected',
      reviewedBy: req.user._id, reviewedAt: new Date(),
      rejectionReason: decision === 'reject' ? rejectionReason : '',
    } }
  );
  if (!claimed) throw new AppError(409, 'This request has already been reviewed');
  if (decision === 'approve') {
    try {
      await Membership.create({
        userId: request.requestedBy, companyId: req.ws.companyId, role,
        departmentIds: department ? [department] : [],
      });
    } catch (error) {
      await JoinRequest.updateOne({ _id: request._id }, { $set: { status: 'Pending' } });
      throw error;
    }
  }
  res.json({ success: true, data: null });
}
