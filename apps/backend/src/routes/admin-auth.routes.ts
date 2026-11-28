import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { adminAuthController } from '../controllers/admin-auth.controller.js';
import { requireAdmin } from '../middleware/auth.middleware.js';

export const adminAuthRouter = Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many login attempts. Please try again in 15 minutes.',
    },
  },
});

adminAuthRouter.post('/login', loginRateLimiter, adminAuthController.login);
adminAuthRouter.post('/logout', requireAdmin, adminAuthController.logout);
adminAuthRouter.get('/me', requireAdmin, adminAuthController.me);
