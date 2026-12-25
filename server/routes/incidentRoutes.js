import { Router } from 'express';
import incidents from '../controllers/incidentController.js';
import { validateBody, validateId } from '../middleware/validationMiddleware.js';
import { incidentSchema } from '../validators/schemas.js';
import { partial } from '../validators/validate.js';

const router = Router();
router.param('id', validateId);
router.route('/').get(incidents.list).post(validateBody(incidentSchema), incidents.create);
router.route('/:id').get(incidents.get).patch(validateBody(partial(incidentSchema)), incidents.update).delete(incidents.remove);
export default router;
