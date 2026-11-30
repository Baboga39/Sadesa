import { Router } from 'express';
import { adminChemicalsController } from '../controllers/admin-chemicals.controller.js';
import { requireAdmin, requirePermission } from '../middleware/auth.middleware.js';

export const adminChemicalsRouter = Router();
adminChemicalsRouter.use(requireAdmin);

adminChemicalsRouter.get('/', adminChemicalsController.list);
adminChemicalsRouter.post('/', requirePermission('CHEMICALS_MANAGE'), adminChemicalsController.create);
adminChemicalsRouter.post('/bulk-import', requirePermission('CHEMICALS_MANAGE'), adminChemicalsController.bulkImport);
adminChemicalsRouter.post('/bulk-delete', requirePermission('CHEMICALS_MANAGE'), adminChemicalsController.bulkRemove);
adminChemicalsRouter.get('/:id', adminChemicalsController.getById);
adminChemicalsRouter.put('/:id', requirePermission('CHEMICALS_MANAGE'), adminChemicalsController.update);
adminChemicalsRouter.patch('/:id/status', requirePermission('CHEMICALS_MANAGE'), adminChemicalsController.updateStatus);
