/**
 * Carry-forward: move unfinished work from SUBMITTED handovers into a draft.
 *
 * Each item is moved by ONE conditional update that changes `currentHandover` and
 * appends to `previousHandovers` together. MongoDB applies a single-document update
 * atomically, on a standalone server too, so:
 * - two drafts racing for an item: only one filter still matches, the other does nothing;
 * - a crash part-way: every item is either fully moved or untouched, and running
 *   again moves the rest;
 * - retrying: already-moved items no longer match.
 */
import Handover from '../models/Handover.js';
import Incident from '../models/Incident.js';
import Task from '../models/Task.js';
import { logActivity } from './activityService.js';

export const KINDS = [
  { Model: Incident, field: 'incidents', unfinished: { status: { $ne: 'Resolved' } } },
  { Model: Task, field: 'tasks', unfinished: { status: { $ne: 'Completed' } } },
];

async function moveItems({ Model, unfinished }, draftId, submittedIds, tenant) {
  const candidates = await Model.find({ ...tenant, ...unfinished, currentHandover: { $in: submittedIds } })
    .select('_id currentHandover');

  let moved = 0;
  for (const item of candidates) {
    const result = await Model.updateOne(
      { _id: item._id, currentHandover: item.currentHandover, ...tenant, ...unfinished },
      { $set: { currentHandover: draftId }, $addToSet: { previousHandovers: item.currentHandover } }
    );
    moved += result.modifiedCount;
  }
  return moved;
}

export async function carryForward(draft, actorId) {
  // Work only ever moves within one department of one company.
  const owner = await Handover.findById(draft._id).select('companyId departmentId').lean();
  if (!owner?.companyId || !owner.departmentId) return { incidents: 0, tasks: 0 };
  const tenant = { companyId: owner.companyId, departmentId: owner.departmentId };
  const submittedIds = await Handover.find({ ...tenant, status: 'submitted' }).distinct('_id');
  const [incidents, tasks] = await Promise.all(
    KINDS.map((kind) => moveItems(kind, draft._id, submittedIds, tenant))
  );

  if (incidents + tasks > 0) {
    await logActivity(
      actorId,
      'ITEMS_CARRIED_FORWARD',
      'Handover',
      { _id: draft._id, ...tenant },
      `Carried ${incidents} incident(s) and ${tasks} task(s) into "${draft.shiftName}"`
    );
  }
  return { incidents, tasks };
}
