import mongoose from 'mongoose';
import { ACK_STATUSES, HANDOVER_STATUSES, ITEM_STATES } from '../utils/constants.js';

const { ObjectId } = mongoose.Schema.Types;

const commentSchema = new mongoose.Schema(
  {
    author: { type: ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, maxlength: 1000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

/** The incoming engineer's answer for one incident or task in this handover. */
const itemStateSchema = new mongoose.Schema(
  {
    itemId: { type: ObjectId, required: true },
    status: { type: String, enum: ITEM_STATES, required: true },
    reason: { type: String, default: '', maxlength: 1000 },
    by: { type: ObjectId, ref: 'User' },
    at: Date,
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    by: { type: ObjectId, ref: 'User', required: true },
    note: { type: String, default: '', maxlength: 1000 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const handoverSchema = new mongoose.Schema(
  {
    // Which company and department own this record. Set by the server, never by the browser.
    companyId: { type: ObjectId, ref: 'Company', default: null },
    departmentId: { type: ObjectId, ref: 'Department', default: null },
    shiftName: { type: String, required: true, trim: true, maxlength: 100 },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    createdBy: { type: ObjectId, ref: 'User', required: true }, // outgoing engineer
    incomingEngineer: { type: ObjectId, ref: 'User', required: true },
    summary: { type: String, default: '', maxlength: 4000 },
    // Which incidents and tasks belong here is NOT stored on the handover. Each item records
    // its currentHandover and previousHandovers (see services/membershipService.js).
    status: { type: String, enum: HANDOVER_STATUSES, default: 'draft' },
    submittedAt: Date,
    acknowledgementStatus: { type: String, enum: ACK_STATUSES, default: 'Pending' },
    acknowledgementComment: { type: String, default: '' },
    acknowledgedBy: { type: ObjectId, ref: 'User' },
    acknowledgedAt: Date,
    comments: [commentSchema],
    itemStates: [itemStateSchema],
    history: [historySchema],
    readinessAtSubmit: Number,
  },
  { timestamps: true }
);

// The database allows only one open draft per engineer, so a double-clicked
// "Create" cannot run carry-forward into two different drafts.
handoverSchema.index({ companyId: 1, createdBy: 1 }, { unique: true, partialFilterExpression: { status: 'draft' } });
handoverSchema.index({ companyId: 1, departmentId: 1, createdAt: -1 });
handoverSchema.index({ companyId: 1, departmentId: 1, status: 1 });
handoverSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('Handover', handoverSchema);
