import { Router } from 'express';
import tasks from '../controllers/taskController.js';
import { validateBody, validateId } from '../middleware/validationMiddleware.js';
import { taskSchema } from '../validators/schemas.js';
import { partial } from '../validators/validate.js';

const router = Router();
router.param('id', validateId);
router.route('/').get(tasks.list).post(validateBody(taskSchema), tasks.create);
router.route('/:id').get(tasks.get).patch(validateBody(partial(taskSchema)), tasks.update).delete(tasks.remove);
export default router;
