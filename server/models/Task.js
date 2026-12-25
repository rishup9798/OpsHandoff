import mongoose from 'mongoose';
import { LEVELS, TASK_STATUSES } from '../utils/constants.js';

const { ObjectId } = mongoose.Schema.Types;

const taskSchema = new mongoose.Schema(
  {
    // Which company and department own this record. Set by the server, never by the browser.
    companyId: { type: ObjectId, ref: 'Company', default: null },
    departmentId: { type: ObjectId, ref: 'Department', default: null },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', maxlength: 4000 },
    nextAction: { type: String, default: '', trim: true, maxlength: 1000 },
    priority: { type: String, enum: LEVELS, required: true },
    status: { type: String, enum: TASK_STATUSES, default: 'Pending' },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    assignedTo: { type: ObjectId, ref: 'User', default: null },
    dueDate: { type: Date, required: true },
    completedAt: Date,
    currentHandover: { type: ObjectId, ref: 'Handover', default: null },
    previousHandovers: [{ type: ObjectId, ref: 'Handover' }],
  },
  { timestamps: true, optimisticConcurrency: true }
);

for (const key of ['createdAt', 'status', 'priority', 'assignedTo', 'currentHandover']) {
  taskSchema.index({ companyId: 1, departmentId: 1, [key]: 1 });
}
taskSchema.index({ status: 1, dueDate: 1 });
taskSchema.index({ currentHandover: 1 });
taskSchema.index({ previousHandovers: 1 });

export default mongoose.model('Task', taskSchema);
