import { Router } from 'express';
import { adminQrController } from '../controllers/admin-qr.controller.js';
import { requireAdmin, requirePermission } from '../middleware/auth.middleware.js';

export const adminQrRouter = Router();
adminQrRouter.use(requireAdmin);

adminQrRouter.get('/qr-code', requirePermission('QR_MANAGE'), adminQrController.getMsdsQr);
adminQrRouter.get('/qr-code/download', requirePermission('QR_MANAGE'), adminQrController.downloadMsdsQr);
adminQrRouter.get('/training-qr-code', requirePermission('QR_MANAGE'), adminQrController.getTrainingQr);
adminQrRouter.get('/training-qr-code/download', requirePermission('QR_MANAGE'), adminQrController.downloadTrainingQr);
adminQrRouter.get('/settings/public-url', requirePermission('QR_MANAGE'), adminQrController.getPublicUrl);
adminQrRouter.put('/settings/public-url', requirePermission('QR_MANAGE'), adminQrController.updatePublicUrl);
adminQrRouter.get('/audit-logs', requirePermission('AUDIT_VIEW'), adminQrController.listAuditLogs);
