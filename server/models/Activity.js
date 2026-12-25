import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const activitySchema = new mongoose.Schema(
  {
    // Which company and department own this record. Set by the server, never by the browser.
    companyId: { type: ObjectId, ref: 'Company', default: null },
    departmentId: { type: ObjectId, ref: 'Department', default: null },
    actor: { type: ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    relatedEntityType: { type: String, enum: ['Incident', 'Task', 'Handover'], required: true },
    relatedEntityId: { type: ObjectId, required: true },
    description: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activitySchema.index({ companyId: 1, departmentId: 1, createdAt: -1 });
activitySchema.index({ createdAt: -1 });
activitySchema.index({ relatedEntityId: 1, createdAt: -1 });

export default mongoose.model('Activity', activitySchema);
