import { rateLimit } from 'express-rate-limit';

const limiter = (options) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many attempts. Please wait a few minutes and try again' },
    ...options,
  });

// Only failed logins count, so normal use is never blocked.
export const loginLimiter = limiter({ limit: () => Number(process.env.LOGIN_LIMIT) || 10, skipSuccessfulRequests: true });
export const registerLimiter = limiter({ limit: () => Number(process.env.REGISTER_LIMIT) || 20 });
export const passwordLimiter = limiter({ limit: () => Number(process.env.LOGIN_LIMIT) || 10, skipSuccessfulRequests: true });
// Invitation tokens and join codes are guessed against, so failures are limited.
export const inviteLimiter = limiter({ limit: () => Number(process.env.INVITE_LIMIT) || 20, skipSuccessfulRequests: true });
