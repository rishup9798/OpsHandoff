import { formatDate } from './format';

/** Plain-text handover report built from saved records (a fixed template, no AI). */
export function buildReport(h) {
  const incident = (i) => `- [${i.severity}] ${i.title} (${i.serviceName}): ${i.status}${i.assignedTo ? `, ${i.assignedTo.name}` : ''}`;
  const task = (t) => `- [${t.priority}] ${t.title}: ${t.status}, due ${formatDate(t.dueDate)}${t.assignedTo ? `, ${t.assignedTo.name}` : ''}`;
  return [
    `SHIFT HANDOVER: ${h.shiftName}`,
    `${formatDate(h.startTime)} to ${formatDate(h.endTime)}`,
    `From ${h.createdBy.name} to ${h.incomingEngineer.name}`,
    '',
    'SUMMARY',
    h.summary || '(none)',
    '',
    `INCIDENTS (${h.incidents.length})`,
    ...(h.incidents.length ? h.incidents.map(incident) : ['- none']),
    '',
    `TASKS (${h.tasks.length})`,
    ...(h.tasks.length ? h.tasks.map(task) : ['- none']),
    '',
    `Acknowledgement: ${h.acknowledgementStatus}`,
    'Item statuses are as of the time this report was generated.',
  ].join('\n');
}
