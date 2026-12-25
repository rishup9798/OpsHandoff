import { randomBytes } from 'node:crypto';
import Company from '../models/Company.js';
import Department from '../models/Department.js';
import Membership from '../models/Membership.js';
import { AppError } from '../utils/AppError.js';

export const normalize = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase();
export const newJoinCode = () => randomBytes(6).toString('base64url').toUpperCase().replace(/[^A-Z0-9]/g, 'X');

/**
 * Create a company, its first department and the creator's admin membership.
 * A standalone MongoDB has no transactions, so a failure removes what was made.
 */
export async function createCompany(user, { companyName, emailDomain = '', industry, companySize, country, firstDepartment }) {
  if (await Company.exists({ normalizedName: normalize(companyName) })) {
    throw new AppError(409, 'A company with this name already exists');
  }
  let company;
  let department;
  try {
    company = await Company.create({
      name: companyName, normalizedName: normalize(companyName), emailDomain, industry, companySize, country,
      joinCode: newJoinCode(), createdBy: user._id,
    });
    department = await Department.create({
      companyId: company._id, name: firstDepartment, normalizedName: normalize(firstDepartment), createdBy: user._id,
    });
    await Membership.create({ userId: user._id, companyId: company._id, role: 'Company Admin', departmentIds: [department._id] });
    return company;
  } catch (error) {
    if (department) await Department.deleteOne({ _id: department._id });
    if (company) await Company.deleteOne({ _id: company._id });
    throw error;
  }
}

/** The companies a user belongs to, for the workspace selector. */
export async function membershipsOf(userId) {
  const rows = await Membership.find({ userId }).populate('companyId', 'name status').populate('departmentIds', 'name');
  return rows
    .filter((m) => m.companyId)
    .map((m) => ({
      companyId: String(m.companyId._id),
      companyName: m.companyId.name,
      role: m.role,
      occupation: m.occupation,
      status: m.companyId.status === 'active' ? m.status : 'suspended',
      departments: m.departmentIds.map((d) => ({ _id: String(d._id), name: d.name })),
      joinedAt: m.createdAt,
    }));
}
