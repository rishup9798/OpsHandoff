import mongoose from 'mongoose';
import { MEMBER_ROLES } from '../utils/constants.js';

const { ObjectId } = mongoose.Schema.Types;

/** A person's place in ONE company. The role here never applies to another company. */
const membershipSchema = new mongoose.Schema(
  {
    userId: { type: ObjectId, ref: 'User', required: true },
    companyId: { type: ObjectId, ref: 'Company', required: true },
    role: { type: String, enum: MEMBER_ROLES, required: true },
    departmentIds: [{ type: ObjectId, ref: 'Department' }],
    // Job title, shown on the profile. It never grants a permission.
    occupation: { type: String, default: '', trim: true, maxlength: 80 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

membershipSchema.index({ userId: 1, companyId: 1 }, { unique: true });
membershipSchema.index({ companyId: 1, departmentIds: 1 });

export default mongoose.model('Membership', membershipSchema);
