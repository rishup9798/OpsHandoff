import Activity from '../models/Activity.js';
import { paginate } from '../utils/query.js';

export async function list(req, res) {
  const filter = req.ws.scope();
  if (['Incident', 'Task', 'Handover'].includes(req.query.type)) filter.relatedEntityType = req.query.type;
  // Drafts are private, so hide other engineers' draft-only events.
  filter.$or = [
    { action: { $nin: ['HANDOVER_CREATED', 'ITEMS_CARRIED_FORWARD'] } },
    { actor: req.user._id },
  ];
  const result = await paginate(Activity, filter, req.query, { populate: { path: 'actor', select: 'name' } });
  res.json({ success: true, ...result });
}
