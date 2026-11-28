import { Router } from 'express';
import { adminDashboardController } from '../controllers/admin-dashboard.controller.js';
import { requireAdmin } from '../middleware/auth.middleware.js';

export const adminDashboardRouter = Router();
adminDashboardRouter.use(requireAdmin);

adminDashboardRouter.get('/', adminDashboardController.getOverview);
