import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { adminDocumentsController } from '../controllers/admin-documents.controller.js';
import { requireAdmin, requirePermission } from '../middleware/auth.middleware.js';

export const adminDocumentsRouter = Router();
adminDocumentsRouter.use(requireAdmin);

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileSizeBytes },
});

adminDocumentsRouter.get('/', adminDocumentsController.list);
adminDocumentsRouter.post(
  '/upload',
  requirePermission('DOCUMENTS_UPLOAD'),
  uploadMiddleware.single('file'),
  adminDocumentsController.uploadSingle,
);
adminDocumentsRouter.post(
  '/upload-batch',
  requirePermission('DOCUMENTS_UPLOAD'),
  uploadMiddleware.array('files', 10),
  adminDocumentsController.uploadBatch,
);
adminDocumentsRouter.get('/chemical/:chemicalId', adminDocumentsController.getChemicalHistory);
adminDocumentsRouter.get('/:id', adminDocumentsController.getById);
adminDocumentsRouter.patch(
  '/:id/current',
  requirePermission('DOCUMENTS_UPLOAD'),
  adminDocumentsController.promoteToCurrent,
);
adminDocumentsRouter.get('/:id/download', adminDocumentsController.download);
adminDocumentsRouter.post(
  '/bulk-delete',
  requirePermission('DOCUMENTS_DELETE'),
  adminDocumentsController.bulkRemove,
);
adminDocumentsRouter.delete(
  '/:id',
  requirePermission('DOCUMENTS_DELETE'),
  adminDocumentsController.remove,
);
