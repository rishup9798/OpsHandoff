/**
 * Incidents and tasks share the same rules (create, list, update, delete, link to
 * a handover), so both controllers are built from this one factory.
 */
import Activity from '../models/Activity.js';
import Handover from '../models/Handover.js';
import { isActiveDepartment, isEligible, resolveDepartment } from '../services/accessService.js';
import { logActivity } from '../services/activityService.js';
import { withLock } from '../utils/lock.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex, paginate } from '../utils/query.js';
import { isId } from '../validators/validate.js';

const PEOPLE = [
  { path: 'assignedTo', select: 'name email' },
  { path: 'createdBy', select: 'name email' },
  { path: 'currentHandover', select: 'shiftName status' },
  { path: 'previousHandovers', select: 'shiftName status startTime' },
  { path: 'departmentId', select: 'name' },
];

async function assertAssignee(userId, companyId, departmentId) {
  if (userId && !(await isEligible(companyId, departmentId, userId))) {
    throw new AppError(400, 'Assigned engineer not found in this department');
  }
}

async function findOwnDraft(handoverId, req) {
  const draft = await Handover.findOne(req.ws.scope({ _id: handoverId, createdBy: req.user._id, status: 'draft' }));
  if (!draft) throw new AppError(400, 'You can only add items to your own draft handover');
  return draft;
}

export function createWorkItemController({ Model, type, doneStatus, doneField, filters }) {
  const label = type.toLowerCase();

  async function findOr404(req) {
    const item = await Model.findOne(req.ws.scope({ _id: req.params.id }));
    if (!item) throw new AppError(404, `${type} not found`);
    return item;
  }

  return {
    async list(req, res) {
      const filter = req.ws.scope();
      for (const key of filters) {
        if (typeof req.query[key] === 'string' && req.query[key]) filter[key] = req.query[key];
      }
      // A department filter can only narrow what the person may already see.
      const wanted = req.query.departmentId;
      if (isId(wanted) && (!req.ws.departmentIds || req.ws.departmentIds.some((d) => String(d) === wanted))) {
        filter.departmentId = wanted;
      }
      if (req.query.assignedTo && isId(req.query.assignedTo)) filter.assignedTo = req.query.assignedTo;
      if (req.query.state === 'unfinished') filter.status = { $ne: doneStatus };
      if (req.query.overdue === 'true' && type === 'Task') {
        filter.status = { $ne: doneStatus };
        filter.dueDate = { $lt: new Date() };
      }
      if (typeof req.query.search === 'string' && req.query.search.trim()) {
        filter.title = { $regex: escapeRegex(req.query.search.trim()), $options: 'i' };
      }
      res.json({ success: true, ...(await paginate(Model, filter, req.query, { populate: PEOPLE })) });
    },

    async get(req, res) {
      const item = await findOr404(req);
      await item.populate(PEOPLE);
      const history = await Activity.find(req.ws.scope({ relatedEntityId: item._id }))
        .sort({ createdAt: -1 })
        .populate('actor', 'name');
      res.json({ success: true, data: { ...item.toJSON(), history } });
    },

    async create(req, res) {
      const { handoverId, departmentId: wanted, ...fields } = req.body;
      // An item added to a draft belongs to the draft's department.
      const draft = handoverId ? await findOwnDraft(handoverId, req) : null;
      const departmentId = draft ? draft.departmentId : await resolveDepartment(req.ws, wanted);
      if (draft && !(await isActiveDepartment(req.ws.companyId, departmentId))) {
        throw new AppError(403, 'This department is archived and takes no new work');
      }
      await assertAssignee(fields.assignedTo, req.ws.companyId, departmentId);
      const insert = (handover) =>
        Model.create({
          ...fields,
          companyId: req.ws.companyId,
          departmentId,
          createdBy: req.user.id,
          currentHandover: handover,
          ...(fields.status === doneStatus && { [doneField]: new Date() }),
        });
      // One write creates the item already linked, under the draft's lock.
      const item = handoverId
        ? await withLock(handoverId, async () => insert((await findOwnDraft(handoverId, req))._id))
        : await insert(null);
      await logActivity(req.user.id, `${type.toUpperCase()}_CREATED`, type, item, `Created ${label} "${item.title}"`);
      res.status(201).json({ success: true, data: item });
    },

    async update(req, res) {
      const item = await findOr404(req);
      if (!(await isActiveDepartment(item.companyId, item.departmentId))) {
        throw new AppError(403, 'This department is archived and does not allow work updates');
      }
      const { handoverId, departmentId, ...fields } = req.body;
      if (departmentId && departmentId !== String(item.departmentId)) {
        throw new AppError(400, `The department of a ${label} cannot be changed`);
      }
      // Only a NEW assignment is checked, so work owned by someone who has since been
      // suspended can still be edited. The No-Drop Gate flags it until it is reassigned.
      if (fields.assignedTo && String(fields.assignedTo) !== String(item.assignedTo)) {
        await assertAssignee(fields.assignedTo, item.companyId, item.departmentId);
      }

      // Linking is allowed only for an item that is not in any handover yet.
      let linked = false;
      if (handoverId && String(item.currentHandover) !== handoverId) {
        await withLock(handoverId, async () => {
          const draft = await findOwnDraft(handoverId, req);
          if (String(draft.departmentId) !== String(item.departmentId)) {
            throw new AppError(400, `That handover belongs to another department`);
          }
          const result = await Model.updateOne(
            { _id: item._id, currentHandover: null },
            { $set: { currentHandover: draft._id } }
          );
          if (!result.modifiedCount) throw new AppError(409, `This ${label} already belongs to a handover`);
        });
        linked = true;
      }

      const previousStatus = item.status;
      item.set(fields);
      if (item.status !== previousStatus) {
        item[doneField] = item.status === doneStatus ? new Date() : undefined;
      }
      const changed = item.modifiedPaths().filter((path) => path !== doneField);
      // Taken under the handover's lock, so an edit cannot slip past the No-Drop check.
      const holder = linked ? handoverId : item.currentHandover && String(item.currentHandover);
      await (holder ? withLock(holder, () => item.save()) : item.save());

      if (linked) changed.push('handover');
      if (changed.length) {
        const statusChanged = item.status !== previousStatus;
        const completed = statusChanged && item.status === doneStatus;
        const action = completed
          ? `${type.toUpperCase()}_${type === 'Task' ? 'COMPLETED' : 'RESOLVED'}`
          : statusChanged
            ? `${type.toUpperCase()}_STATUS_CHANGED`
            : `${type.toUpperCase()}_UPDATED`;
        const what = statusChanged
          ? `status ${previousStatus} → ${item.status}`
          : changed.join(', ');
        await logActivity(req.user.id, action, type, item, `Updated "${item.title}": ${what}`);
      }
      res.json({ success: true, data: item });
    },

    async remove(req, res) {
      const item = await findOr404(req);
      if (!req.ws.permissions.includes('records:moderate') && String(item.createdBy) !== req.user.id) {
        throw new AppError(403, `Only the creator, a manager or an admin can delete this ${label}`);
      }
      const kept = new AppError(409, `This ${label} is part of a submitted handover and must be kept`);
      const current = item.currentHandover;
      if (item.previousHandovers.length) throw kept;

      const erase = async () => {
        if (current && (await Handover.exists({ _id: current, status: 'submitted' }))) throw kept;
        // Deletes only if the item has not moved since it was read.
        const result = await Model.deleteOne({ _id: item._id, currentHandover: current, previousHandovers: { $size: 0 } });
        if (!result.deletedCount) throw new AppError(409, `This ${label} changed. Reload and try again`);
      };
      await (current ? withLock(String(current), erase) : erase());
      await logActivity(req.user.id, `${type.toUpperCase()}_DELETED`, type, item, `Deleted ${label} "${item.title}"`);
      res.json({ success: true, data: null });
    },
  };
}
