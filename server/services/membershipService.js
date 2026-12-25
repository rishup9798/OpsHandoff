/**
 * Which items belong to a handover.
 *
 * An item records `currentHandover` and `previousHandovers`. That is the only place
 * the relationship is stored, so it can never disagree with a second list.
 */
import Incident from '../models/Incident.js';
import Task from '../models/Task.js';

export const itemsIn = (handoverIds) => ({
  $or: [{ currentHandover: { $in: handoverIds } }, { previousHandovers: { $in: handoverIds } }],
});

/** Return plain handover objects with `incidents` and `tasks` filled in. */
export async function withItems(handovers, { details = false } = {}) {
  const ids = handovers.map((h) => h._id);
  const load = (Model) => {
    const query = Model.find(itemsIn(ids)).sort({ createdAt: 1 });
    if (details) return query.populate('assignedTo', 'name');
    return query.select('_id currentHandover previousHandovers');
  };
  const [incidents, tasks] = await Promise.all([load(Incident), load(Task)]);

  const belongs = (item, id) =>
    String(item.currentHandover) === id || item.previousHandovers.some((p) => String(p) === id);
  const pick = (items, id) =>
    items.filter((item) => belongs(item, id)).map((item) => (details ? item.toJSON() : item._id));

  return handovers.map((h) => ({ ...h.toJSON(), incidents: pick(incidents, h.id), tasks: pick(tasks, h.id) }));
}
