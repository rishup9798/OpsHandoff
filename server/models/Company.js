import mongoose from 'mongoose';
import { COMPANY_SIZES } from '../utils/constants.js';

const { ObjectId } = mongoose.Schema.Types;

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    normalizedName: { type: String, required: true, unique: true },
    emailDomain: { type: String, default: '', lowercase: true, trim: true, maxlength: 100 },
    industry: { type: String, required: true, trim: true, maxlength: 80 },
    companySize: { type: String, enum: COMPANY_SIZES, required: true },
    country: { type: String, required: true, trim: true, maxlength: 80 },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    // Lets someone ask to join. It gives no access: an admin must approve the request.
    joinCode: { type: String, required: true, unique: true },
    createdBy: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Company', companySchema);
