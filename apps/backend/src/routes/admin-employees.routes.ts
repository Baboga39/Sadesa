import { Router } from 'express';
import { adminEmployeesController } from '../controllers/admin-employees.controller.js';
import { requireAdmin, requirePermission } from '../middleware/auth.middleware.js';

export const adminEmployeesRouter = Router();
adminEmployeesRouter.use(requireAdmin, requirePermission('TRAINING_MANAGE'));

adminEmployeesRouter.get('/departments', adminEmployeesController.listDepartments);
adminEmployeesRouter.get('/', adminEmployeesController.list);
adminEmployeesRouter.get('/:id', adminEmployeesController.getById);
adminEmployeesRouter.post('/', adminEmployeesController.create);
adminEmployeesRouter.post('/bulk-import', adminEmployeesController.bulkImport);
adminEmployeesRouter.post('/bulk-delete', adminEmployeesController.bulkRemove);
adminEmployeesRouter.put('/:id', adminEmployeesController.update);
adminEmployeesRouter.patch('/:id/status', adminEmployeesController.updateStatus);
adminEmployeesRouter.delete('/:id', adminEmployeesController.remove);
