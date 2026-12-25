import mongoose from 'mongoose';
import { MEMBER_ROLES } from '../utils/constants.js';

const { ObjectId } = mongoose.Schema.Types;

const invitationSchema = new mongoose.Schema(
  {
    companyId: { type: ObjectId, ref: 'Company', required: true },
    departmentId: { type: ObjectId, ref: 'Department', default: null },
    invitedEmail: { type: String, required: true, lowercase: true, trim: true },
    intendedRole: { type: String, enum: MEMBER_ROLES, required: true },
    // Only the SHA-256 of the token is kept. The token itself is shown once to the inviter.
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'accepted', 'revoked', 'expired'], default: 'pending' },
    invitedBy: { type: ObjectId, ref: 'User', required: true },
    acceptedBy: { type: ObjectId, ref: 'User' },
    acceptedAt: Date,
  },
  { timestamps: true }
);

invitationSchema.index({ companyId: 1, invitedEmail: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });

export default mongoose.model('Invitation', invitationSchema);
