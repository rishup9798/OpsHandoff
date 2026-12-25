import mongoose from 'mongoose';
import { INCIDENT_STATUSES, LEVELS } from '../utils/constants.js';

const { ObjectId } = mongoose.Schema.Types;

const incidentSchema = new mongoose.Schema(
  {
    // Which company and department own this record. Set by the server, never by the browser.
    companyId: { type: ObjectId, ref: 'Company', default: null },
    departmentId: { type: ObjectId, ref: 'Department', default: null },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, maxlength: 4000 },
    severity: { type: String, enum: LEVELS, required: true },
    status: { type: String, enum: INCIDENT_STATUSES, default: 'Open' },
    serviceName: { type: String, required: true, trim: true, maxlength: 100 },
    progressNotes: { type: String, default: '', maxlength: 4000 }, // latest investigation notes
    nextAction: { type: String, default: '', trim: true, maxlength: 1000 }, // what happens next
    rootCause: { type: String, default: '', maxlength: 4000 },
    resolution: { type: String, default: '', maxlength: 4000 },
    resolvedAt: Date,
    createdBy: { type: ObjectId, ref: 'User', required: true },
    assignedTo: { type: ObjectId, ref: 'User', default: null },
    currentHandover: { type: ObjectId, ref: 'Handover', default: null },
    previousHandovers: [{ type: ObjectId, ref: 'Handover' }],
  },
  { timestamps: true, optimisticConcurrency: true }
);

for (const key of ['createdAt', 'status', 'severity', 'assignedTo', 'currentHandover']) {
  incidentSchema.index({ companyId: 1, departmentId: 1, [key]: 1 });
}
incidentSchema.index({ status: 1, severity: 1 });
incidentSchema.index({ currentHandover: 1 });
incidentSchema.index({ previousHandovers: 1 });
incidentSchema.index({ createdAt: -1 });

export default mongoose.model('Incident', incidentSchema);
