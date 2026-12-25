import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const joinRequestSchema = new mongoose.Schema(
  {
    companyId: { type: ObjectId, ref: 'Company', required: true },
    requestedDepartmentId: { type: ObjectId, ref: 'Department', default: null },
    requestedBy: { type: ObjectId, ref: 'User', required: true },
    reason: { type: String, default: '', maxlength: 500 },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'], default: 'Pending' },
    reviewedBy: { type: ObjectId, ref: 'User' },
    reviewedAt: Date,
    rejectionReason: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

joinRequestSchema.index({ companyId: 1, requestedBy: 1 }, { unique: true, partialFilterExpression: { status: 'Pending' } });

export default mongoose.model('JoinRequest', joinRequestSchema);
