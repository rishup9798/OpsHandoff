import Incident from '../models/Incident.js';
import { createWorkItemController } from './workItemController.js';

export default createWorkItemController({
  Model: Incident,
  type: 'Incident',
  doneStatus: 'Resolved',
  doneField: 'resolvedAt',
  filters: ['severity', 'status'],
});
