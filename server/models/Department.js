import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const departmentSchema = new mongoose.Schema(
  {
    companyId: { type: ObjectId, ref: 'Company', required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    normalizedName: { type: String, required: true },
    description: { type: String, default: '', maxlength: 500 },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
    createdBy: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

departmentSchema.index({ companyId: 1, normalizedName: 1 }, { unique: true });

export default mongoose.model('Department', departmentSchema);
