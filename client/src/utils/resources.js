/** Everything that differs between incidents and tasks lives here. */
import { INCIDENT_STATUSES, LEVELS, TASK_STATUSES } from './format';

export const RESOURCES = {
  incidents: {
    singular: 'incident',
    title: 'Incidents',
    path: '/incidents',
    level: 'severity',
    statuses: INCIDENT_STATUSES,
    done: 'Resolved',
    fields: [
      { name: 'title', label: 'Title', required: true, minLength: 3, maxLength: 140, wide: true },
      { name: 'serviceName', label: 'Affected service', required: true, maxLength: 100 },
      { name: 'severity', label: 'Severity', type: 'select', options: LEVELS, initial: 'Medium' },
      { name: 'status', label: 'Status', type: 'select', options: INCIDENT_STATUSES, initial: 'Open' },
      { name: 'assignedTo', label: 'Assigned engineer', type: 'user' },
      { name: 'description', label: 'Description', type: 'textarea', required: true, wide: true },
      { name: 'progressNotes', label: 'Latest progress notes (needed to hand over)', type: 'textarea', wide: true },
      { name: 'nextAction', label: 'Next action (needed to hand over)', type: 'textarea', wide: true },
      { name: 'rootCause', label: 'Root-cause notes', type: 'textarea', wide: true },
      { name: 'resolution', label: 'Resolution', type: 'textarea', wide: true },
    ],
  },
  tasks: {
    singular: 'task',
    title: 'Tasks',
    path: '/tasks',
    level: 'priority',
    statuses: TASK_STATUSES,
    done: 'Completed',
    fields: [
      { name: 'title', label: 'Title', required: true, minLength: 3, maxLength: 140, wide: true },
      { name: 'priority', label: 'Priority', type: 'select', options: LEVELS, initial: 'Medium' },
      { name: 'status', label: 'Status', type: 'select', options: TASK_STATUSES, initial: 'Pending' },
      { name: 'assignedTo', label: 'Assigned engineer', type: 'user' },
      { name: 'dueDate', label: 'Due date', type: 'datetime-local', required: true },
      { name: 'description', label: 'Instructions (needed to hand over)', type: 'textarea', wide: true },
      { name: 'nextAction', label: 'Next action (needed to hand over)', type: 'textarea', wide: true },
    ],
  },
};
