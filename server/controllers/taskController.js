import Task from '../models/Task.js';
import { createWorkItemController } from './workItemController.js';

export default createWorkItemController({
  Model: Task,
  type: 'Task',
  doneStatus: 'Completed',
  doneField: 'completedAt',
  filters: ['priority', 'status'],
});
