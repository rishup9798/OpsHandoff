import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { loginLimiter, passwordLimiter, registerLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validationMiddleware.js';
import { loginSchema, passwordSchema, profileSchema, registerCompanySchema, registerSchema } from '../validators/schemas.js';

const router = Router();
router.post('/register', registerLimiter, validateBody(registerSchema), auth.register);
router.post('/register-company', registerLimiter, validateBody(registerCompanySchema), auth.registerCompany);
router.post('/login', loginLimiter, validateBody(loginSchema), auth.login);
router.get('/me', protect, auth.me);
router.patch('/me', protect, validateBody(profileSchema), auth.updateProfile);
router.patch('/password', passwordLimiter, protect, validateBody(passwordSchema), auth.changePassword);
export default router;
