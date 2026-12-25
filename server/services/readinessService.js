/**
 * No-Drop Handover Gate. A handover can be submitted only when every unresolved item
 * in it says what it is, who owns it and what happens next.
 *
 * Score = information 40% + ownership 25% + next action 25% + incoming engineer 10%.
 * Each part is the share of its checks that pass; with no unresolved items, ownership
 * and next action count as complete. Any failed check also blocks submission.
 */
import Incident from '../models/Incident.js';
import Task from '../models/Task.js';
import { isEligible } from './accessService.js';

export const WEIGHTS = { information: 40, ownership: 25, nextAction: 25, incoming: 10 };

const filled = (value) => Boolean(String(value ?? '').trim());

const INFORMATION = {
  incident: [
    ['title', 'title'], ['serviceName', 'affected service'], ['severity', 'severity'], ['status', 'status'],
    ['description', 'description'], ['progressNotes', 'latest progress notes'],
  ],
  task: [
    ['title', 'title'], ['description', 'instructions'], ['priority', 'priority'], ['status', 'status'],
    ['dueDate', 'due date'],
  ],
};

export async function assess(handover) {
  const inDraft = { companyId: handover.companyId, departmentId: handover.departmentId, currentHandover: handover._id };
  const [incidents, tasks] = await Promise.all([
    Incident.find({ ...inDraft, status: { $ne: 'Resolved' } }).lean(),
    Task.find({ ...inDraft, status: { $ne: 'Completed' } }).lean(),
  ]);
  const items = [...incidents.map((x) => ['incident', x]), ...tasks.map((x) => ['task', x])];

  const tally = Object.fromEntries(Object.keys(WEIGHTS).map((key) => [key, { passed: 0, total: 0 }]));
  const blockers = [];
  const warnings = [];
  const completed = [];
  const check = (part, ok, problem) => {
    tally[part].total += 1;
    if (ok) tally[part].passed += 1;
    else blockers.push(problem);
  };

  check('information', filled(handover.summary), { field: 'summary', message: 'Shift summary is missing' });

  const eligible = new Map();
  const canOwn = async (userId) => {
    if (!userId) return false;
    const key = String(userId);
    if (!eligible.has(key)) eligible.set(key, await isEligible(handover.companyId, handover.departmentId, userId));
    return eligible.get(key);
  };

  for (const [kind, item] of items) {
    const before = blockers.length;
    const problem = (field, label) => ({
      kind, itemId: String(item._id), title: item.title, field,
      message: `${kind === 'incident' ? 'Incident' : 'Task'} "${item.title}" is missing ${label}`,
    });
    for (const [field, label] of INFORMATION[kind]) check('information', filled(item[field]), problem(field, label));
    check('ownership', await canOwn(item.assignedTo), problem('assignedTo', 'a responsible engineer'));
    check('nextAction', filled(item.nextAction), problem('nextAction', 'a next action'));
    if (blockers.length === before) completed.push({ kind, itemId: String(item._id), title: item.title });
    if (kind === 'task' && item.dueDate < new Date()) warnings.push({ kind, itemId: String(item._id), message: `Task "${item.title}" is overdue` });
    if (kind === 'incident' && item.severity === 'Critical' && item.status === 'Open') {
      warnings.push({ kind, itemId: String(item._id), message: `Critical incident "${item.title}" has no investigation started` });
    }
  }

  const incomingOk = String(handover.incomingEngineer) !== String(handover.createdBy) && (await canOwn(handover.incomingEngineer));
  check('incoming', incomingOk, { field: 'incomingEngineer', message: 'The incoming engineer must be a member of the authorized workspace' });

  // Urgent work left out of every handover is the easiest thing to drop: say so.
  const loose = { companyId: handover.companyId, departmentId: handover.departmentId, currentHandover: null };
  const [looseIncidents, looseTasks] = await Promise.all([
    Incident.countDocuments({ ...loose, status: { $ne: 'Resolved' }, severity: { $in: ['Critical', 'High'] } }),
    Task.countDocuments({ ...loose, status: { $ne: 'Completed' }, priority: { $in: ['Critical', 'High'] } }),
  ]);
  if (looseIncidents + looseTasks) {
    warnings.push({ message: `${looseIncidents + looseTasks} critical or high item(s) in this department are not in any handover` });
  }

  const score = Math.round(
    Object.entries(WEIGHTS).reduce((sum, [part, weight]) => {
      const { passed, total } = tally[part];
      return sum + weight * (total ? passed / total : 1);
    }, 0)
  );

  return {
    ready: blockers.length === 0,
    // Rounding must never show 100 while something is still missing.
    score: blockers.length ? Math.min(score, 99) : 100,
    weights: WEIGHTS,
    parts: tally,
    itemCount: items.length,
    completed,
    blockers,
    warnings,
  };
}
