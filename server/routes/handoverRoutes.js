import { Router } from 'express';
import * as handovers from '../controllers/handoverController.js';
import { validateBody, validateId } from '../middleware/validationMiddleware.js';
import { commentSchema, handoverSchema, itemAnswerSchema } from '../validators/schemas.js';

const router = Router();
router.param('id', validateId);
router.route('/').get(handovers.list).post(validateBody(handoverSchema), handovers.create);
router.route('/:id').get(handovers.get).put(validateBody(handoverSchema), handovers.update);
router.param('itemId', validateId);
router.get('/:id/readiness', handovers.readiness);
router.patch('/:id/items/:itemId', validateBody(itemAnswerSchema), handovers.answerItem);
router.patch('/:id/submit', handovers.submit);
router.patch('/:id/acknowledge', handovers.acknowledge);
router.patch('/:id/clarification', validateBody(commentSchema), handovers.requestClarification);
router.post('/:id/comments', validateBody(commentSchema), handovers.addComment);
export default router;
