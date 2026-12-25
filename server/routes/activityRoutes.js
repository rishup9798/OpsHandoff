import { Router } from 'express';
import { list } from '../controllers/activityController.js';

const router = Router();
router.get('/', list);
export default router;
