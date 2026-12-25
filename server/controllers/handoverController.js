import Handover from '../models/Handover.js';
import { isEligible, resolveDepartment } from '../services/accessService.js';
import { assess } from '../services/readinessService.js';
import { logActivity } from '../services/activityService.js';
import { carryForward, KINDS } from '../services/carryForwardService.js';
import { withItems } from '../services/membershipService.js';
import { AppError } from '../utils/AppError.js';
import { withLock } from '../utils/lock.js';
import { escapeRegex, paginate } from '../utils/query.js';

const PEOPLE = [
  { path: 'createdBy', select: 'name email' },
  { path: 'incomingEngineer', select: 'name email' },
  { path: 'acknowledgedBy', select: 'name' },
  { path: 'comments.author', select: 'name' },
  { path: 'history.by', select: 'name' },
  { path: 'departmentId', select: 'name' },
];

/** Another company's or department's handover is simply "not found". */
async function findOr404(req) {
  const handover = await Handover.findOne(req.ws.scope({ _id: req.params.id }));
  if (!handover) throw new AppError(404, 'Handover not found');
  return handover;
}

/** Drafts are private to their author. */
function assertVisible(handover, user) {
  if (handover.status === 'draft' && String(handover.createdBy) !== user.id) {
    throw new AppError(404, 'Handover not found');
  }
}

async function assertValidDetails({ startTime, endTime, incomingEngineer }, user, companyId, departmentId) {
  if (endTime <= startTime) throw new AppError(400, 'Shift end time must be after the start time');
  if (String(incomingEngineer) === user.id) throw new AppError(400, 'Choose another engineer as the incoming engineer');
  if (!(await isEligible(companyId, departmentId, incomingEngineer))) {
    throw new AppError(400, 'The incoming engineer must be a member of the authorized workspace');
  }
}

/**
 * Make the draft's selection match `selected` ({ incidents, tasks }). All or nothing:
 * if any requested item cannot be taken, the ones taken by this call are released.
 */
async function setItems(draft, selected) {
  const claimed = [];
  const tenant = { companyId: draft.companyId, departmentId: draft.departmentId };
  try {
    for (const { Model, field } of KINDS) {
      for (const itemId of selected[field] ?? []) {
        // Already part of this draft (possibly resolved since): nothing to do.
        if (await Model.exists({ _id: itemId, currentHandover: draft._id })) continue;
        // Only an item that is in no handover can be picked.
        const result = await Model.updateOne(
          { _id: itemId, currentHandover: null, ...tenant },
          { $set: { currentHandover: draft._id } }
        );
        if (!result.modifiedCount) {
          throw new AppError(409, 'A selected item is missing or already belongs to another handover');
        }
        claimed.push({ Model, itemId });
      }
    }
  } catch (error) {
    for (const { Model, itemId } of claimed) {
      await Model.updateOne({ _id: itemId, currentHandover: draft._id }, { $set: { currentHandover: null } });
    }
    throw error;
  }
  // Release unticked items. Carried-forward items (with history) always stay.
  for (const { Model, field } of KINDS) {
    if (!selected[field]) continue;
    await Model.updateMany(
      { currentHandover: draft._id, previousHandovers: { $size: 0 }, _id: { $nin: selected[field] } },
      { $set: { currentHandover: null } }
    );
  }
}

export async function list(req, res) {
  const { status, acknowledgement, search, mine } = req.query;
  const and = [req.ws.scope(), { $or: [{ status: 'submitted' }, { createdBy: req.user._id }] }];
  if (status === 'draft' || status === 'submitted') and.push({ status });
  if (typeof acknowledgement === 'string' && acknowledgement) and.push({ acknowledgementStatus: acknowledgement });
  if (mine === 'incoming') and.push({ incomingEngineer: req.user._id });
  if (mine === 'outgoing') and.push({ createdBy: req.user._id });
  if (typeof search === 'string' && search.trim()) {
    const regex = { $regex: escapeRegex(search.trim()), $options: 'i' };
    and.push({ $or: [{ shiftName: regex }, { summary: regex }] });
  }
  const result = await paginate(Handover, { $and: and }, req.query, { populate: PEOPLE });
  res.json({ success: true, data: await withItems(result.data), meta: result.meta });
}

export async function get(req, res) {
  const handover = await findOr404(req);
  assertVisible(handover, req.user);
  const readiness = await assess(handover);
  await handover.populate(PEOPLE);
  const [data] = await withItems([handover], { details: true });
  res.json({ success: true, data: { ...data, readiness } });
}

export async function readiness(req, res) {
  const handover = await findOr404(req);
  assertVisible(handover, req.user);
  res.json({ success: true, data: await assess(handover) });
}

const present = async (handover) => (await withItems([await Handover.findById(handover._id)]))[0];

export async function create(req, res) {
  const { incidents = [], tasks = [], departmentId: wanted, ...details } = req.body;
  const departmentId = await resolveDepartment(req.ws, wanted);
  await assertValidDetails(details, req.user, req.ws.companyId, departmentId);

  // The unique draft index rejects a second draft here, before anything moves.
  const draft = await Handover.create({ ...details, companyId: req.ws.companyId, departmentId, createdBy: req.user.id });
  const carried = await withLock(draft.id, async () => {
    try {
      await setItems(draft, { incidents, tasks });
    } catch (error) {
      await draft.deleteOne();
      throw error;
    }
    return carryForward(draft, req.user.id);
  });
  await logActivity(req.user.id, 'HANDOVER_CREATED', 'Handover', draft, `Created handover "${draft.shiftName}"`);
  res.status(201).json({ success: true, data: await present(draft), meta: { carried } });
}

async function findOwnDraft(req) {
  const handover = await findOr404(req);
  assertVisible(handover, req.user);
  if (String(handover.createdBy) !== req.user.id) throw new AppError(403, 'Only the outgoing engineer can change this handover');
  if (handover.status !== 'draft') throw new AppError(409, 'A submitted handover cannot be edited');
  return handover;
}

export async function update(req, res) {
  await withLock(req.params.id, async () => {
    const draft = await findOwnDraft(req);
    const { incidents, tasks, departmentId, ...details } = req.body;
    if (departmentId && departmentId !== String(draft.departmentId)) {
      throw new AppError(400, 'The department of a handover cannot be changed');
    }
    await assertValidDetails(details, req.user, draft.companyId, draft.departmentId);
    await setItems(draft, { incidents, tasks });
    // The status filter means a submitted handover can never be overwritten.
    const saved = await Handover.findOneAndUpdate(
      { _id: draft._id, status: 'draft' },
      { $set: details },
      { runValidators: true }
    );
    if (!saved) throw new AppError(409, 'A submitted handover cannot be edited');
  });
  res.json({ success: true, data: await present({ _id: req.params.id }) });
}

export async function submit(req, res) {
  const handover = await withLock(req.params.id, async () => {
    const draft = await findOwnDraft(req);

    // Pick up anything submitted by others since this draft was created.
    await carryForward(draft, req.user.id);
    const report = await assess(draft);
    if (!report.ready) {
      throw new AppError(400, `Handover submission blocked: required information is missing. ${report.blockers[0].message}`, { readiness: report });
    }
    const unfinished = [...report.completed].map((item) => ({ itemId: item.itemId, status: 'Pending Acceptance' }));
    const submitted = await Handover.findOneAndUpdate(
      { _id: draft._id, status: 'draft' },
      {
        $set: { status: 'submitted', submittedAt: new Date(), itemStates: unfinished, readinessAtSubmit: report.score },
        $push: { history: { action: 'Submitted', by: req.user._id } },
      },
      { returnDocument: 'after' }
    );
    if (!submitted) throw new AppError(409, 'This handover was already submitted');
    return submitted;
  });
  await logActivity(req.user.id, 'HANDOVER_SUBMITTED', 'Handover', handover, `Submitted "${handover.shiftName}"`);
  res.json({ success: true, data: await present(handover) });
}

/** A submitted handover that this user is the incoming engineer of. */
async function findToAnswer(req) {
  const current = await findOr404(req);
  assertVisible(current, req.user);
  if (current.status !== 'submitted') throw new AppError(409, 'This handover has not been submitted yet');
  if (String(current.incomingEngineer) !== req.user.id) {
    throw new AppError(403, 'Only the assigned incoming engineer can respond to this handover');
  }
  if (current.acknowledgementStatus === 'Acknowledged') throw new AppError(409, 'This handover is already acknowledged');
  await assertMayReceive(current, req.user);
  return current;
}

async function assertMayReceive(handover, user) {
  if (!(await isEligible(handover.companyId, handover.departmentId, user._id))) {
    throw new AppError(403, 'You can no longer take responsibility in this department');
  }
}

/** Acknowledging accepts responsibility for every item that has no open question. */
export async function acknowledge(req, res) {
  const handover = await withLock(req.params.id, async () => {
    const current = await findToAnswer(req);
    const open = current.itemStates.filter((s) => s.status === 'Clarification Requested').length;
    if (open) throw new AppError(409, `Accept the ${open} item(s) with a clarification request before acknowledging`);
    const now = new Date();
    for (const state of current.itemStates) {
      if (state.status !== 'Accepted') Object.assign(state, { status: 'Accepted', by: req.user._id, at: now });
    }
    Object.assign(current, { acknowledgementStatus: 'Acknowledged', acknowledgedBy: req.user._id, acknowledgedAt: now });
    current.history.push({ action: 'Acknowledged', by: req.user._id });
    return current.save();
  });
  await logActivity(req.user.id, 'HANDOVER_ACKNOWLEDGED', 'Handover', handover, `Acknowledged "${handover.shiftName}"`);
  res.json({ success: true, data: await present(handover) });
}

export async function requestClarification(req, res) {
  const { comment } = req.body;
  const handover = await withLock(req.params.id, async () => {
    const current = await findToAnswer(req);
    Object.assign(current, {
      acknowledgementStatus: 'Clarification Requested',
      acknowledgementComment: comment,
      acknowledgedBy: req.user._id,
      acknowledgedAt: new Date(),
    });
    current.comments.push({ author: req.user._id, text: comment });
    current.history.push({ action: 'Clarification requested', by: req.user._id, note: comment });
    return current.save();
  });
  await logActivity(req.user.id, 'CLARIFICATION_REQUESTED', 'Handover', handover, `Asked for clarification on "${handover.shiftName}"`);
  res.json({ success: true, data: await present(handover) });
}

/** Accept one item, or ask about it. Separate from acknowledging the whole handover. */
export async function answerItem(req, res) {
  const { decision, reason = '' } = req.body;
  if (decision === 'clarify' && reason.length < 3) throw new AppError(400, 'Say what needs clarifying');
  const { handover, changed, title } = await withLock(req.params.id, async () => {
    const current = await findOr404(req);
    assertVisible(current, req.user);
    if (current.status !== 'submitted') throw new AppError(409, 'This handover has not been submitted yet');
    if (String(current.incomingEngineer) !== req.user.id) {
      throw new AppError(403, 'Only the assigned incoming engineer can respond to this handover');
    }
    await assertMayReceive(current, req.user);
    const [{ incidents, tasks }] = await withItems([current], { details: true });
    const item = [...incidents, ...tasks].find((x) => String(x._id) === req.params.itemId);
    if (!item) throw new AppError(404, 'That item is not part of this handover');

    let state = current.itemStates.find((s) => String(s.itemId) === req.params.itemId);
    const next = decision === 'accept' ? 'Accepted' : 'Clarification Requested';
    // Repeating an acceptance changes nothing.
    if (state?.status === next && decision === 'accept') return { handover: current, changed: false };
    if (current.acknowledgementStatus === 'Acknowledged') throw new AppError(409, 'This handover is already acknowledged');
    if (!state) {
      current.itemStates.push({ itemId: item._id, status: next });
      state = current.itemStates.at(-1);
    }
    Object.assign(state, { status: next, reason: decision === 'clarify' ? reason : '', by: req.user._id, at: new Date() });
    current.history.push({
      action: decision === 'accept' ? `Accepted "${item.title}"` : `Asked about "${item.title}"`,
      by: req.user._id,
      note: decision === 'clarify' ? reason : '',
    });
    return { handover: await current.save(), changed: true, title: item.title };
  });
  if (changed) {
    await logActivity(req.user.id, decision === 'accept' ? 'ITEM_ACCEPTED' : 'ITEM_CLARIFICATION_REQUESTED', 'Handover', handover,
      `${decision === 'accept' ? 'Accepted' : 'Asked about'} "${title}"`);
  }
  res.json({ success: true, data: await present(handover) });
}

/** Lets the two engineers on a handover reply to each other. */
export async function addComment(req, res) {
  const handover = await findOr404(req);
  assertVisible(handover, req.user);
  const participants = [String(handover.createdBy), String(handover.incomingEngineer)];
  if (handover.status !== 'submitted' || !participants.includes(req.user.id)) {
    throw new AppError(403, 'Only the two engineers on a submitted handover can comment');
  }
  // An atomic push, so two replies sent together are both kept.
  await Handover.updateOne({ _id: handover._id }, {
    $push: {
      comments: { author: req.user.id, text: req.body.comment },
      history: { action: 'Replied', by: req.user._id, note: req.body.comment },
    },
  });
  await logActivity(req.user.id, 'HANDOVER_COMMENTED', 'Handover', handover, `Commented on "${handover.shiftName}"`);
  res.status(201).json({ success: true, data: await present(handover) });
}
