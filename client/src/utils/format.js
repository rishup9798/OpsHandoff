export const LEVELS = ['Critical', 'High', 'Medium', 'Low'];
export const INCIDENT_STATUSES = ['Open', 'Investigating', 'Monitoring', 'Resolved'];
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];

export const COLORS = { Critical: '#f87171', High: '#fb923c', Medium: '#fbbf24', Low: '#60a5fa', Resolved: '#34d399' };

export const formatDate = (value) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

/** Value for <input type="datetime-local"> in the user's own time zone. */
export function toInputDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export const fromInputDate = (value) => (value ? new Date(value).toISOString() : '');

export const isOverdue = (task) => task.status !== 'Completed' && new Date(task.dueDate) < new Date();
