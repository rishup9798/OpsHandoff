/** Live No-Drop figures for the dashboard and the readiness page. All scoped. */
import Handover from '../models/Handover.js';
import Incident from '../models/Incident.js';
import Task from '../models/Task.js';
import { assess } from './readinessService.js';

export async function gateSummary(req) {
  const { scope } = req.ws;
  const [incidents, tasks, submitted, drafts] = await Promise.all([
    Incident.find(scope({ status: { $ne: 'Resolved' } })).populate('assignedTo', 'name').lean(),
    Task.find(scope({ status: { $ne: 'Completed' } })).populate('assignedTo', 'name').lean(),
    Handover.find(scope({ status: 'submitted', acknowledgementStatus: { $ne: 'Acknowledged' } }))
      .select('shiftName itemStates acknowledgementStatus')
      .lean(),
    Handover.find(scope({ status: 'draft', createdBy: req.user._id })),
  ]);

  // Open questions and pending acceptances, counted only for items still unfinished.
  const open = new Set([...incidents, ...tasks].map((x) => String(x._id)));
  const asked = new Set();
  const waiting = new Set();
  for (const handover of submitted) {
    for (const state of handover.itemStates ?? []) {
      const key = String(state.itemId);
      if (!open.has(key)) continue;
      if (state.status === 'Clarification Requested') asked.add(key);
      if (state.status === 'Pending Acceptance') waiting.add(key);
    }
  }

  const risk = (item, kind) => {
    const reasons = [];
    const urgent = ['Critical', 'High'].includes(item.severity ?? item.priority);
    if (urgent && !item.assignedTo) reasons.push('No responsible engineer');
    if (urgent && !item.nextAction?.trim()) reasons.push('No next action');
    if (kind === 'task' && item.dueDate < new Date()) reasons.push('Overdue');
    if (asked.has(String(item._id))) reasons.push('Clarification requested');
    return reasons.length
      ? { kind, id: String(item._id), title: item.title, level: item.severity ?? item.priority, owner: item.assignedTo?.name ?? null, reasons }
      : null;
  };
  const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  const atRisk = [...incidents.map((x) => risk(x, 'incident')), ...tasks.map((x) => risk(x, 'task'))]
    .filter(Boolean)
    .sort((a, b) => rank[a.level] - rank[b.level] || b.reasons.length - a.reasons.length);

  const reports = await Promise.all(drafts.map(async (d) => ({ id: d.id, shiftName: d.shiftName, ...(await assess(d)) })));

  return {
    criticalIncidents: incidents.filter((i) => i.severity === 'Critical').length,
    pendingAcceptance: waiting.size,
    clarificationRequests: asked.size + submitted.filter((h) => h.acknowledgementStatus === 'Clarification Requested').length,
    readiness: reports.length ? Math.min(...reports.map((r) => r.score)) : null,
    drafts: reports,
    atRiskTotal: atRisk.length,
    atRisk: atRisk.slice(0, 20),
  };
}
