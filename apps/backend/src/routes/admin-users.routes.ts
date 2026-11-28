import { Router } from 'express';
import { adminUsersController } from '../controllers/admin-users.controller.js';
import { requireAdmin, requirePermission } from '../middleware/auth.middleware.js';

export const adminUsersRouter = Router();
adminUsersRouter.use(requireAdmin, requirePermission('USERS_MANAGE'));

adminUsersRouter.get('/', adminUsersController.list);
adminUsersRouter.post('/', adminUsersController.create);
adminUsersRouter.put('/:id', adminUsersController.update);
adminUsersRouter.patch('/:id/status', adminUsersController.updateStatus);
