import { Router } from 'express';
import { publicController } from '../controllers/public.controller.js';

export const publicRouter = Router();

publicRouter.get('/chemicals', publicController.listChemicals);
publicRouter.get('/chemicals/:id', publicController.getChemicalById);
publicRouter.get('/chemicals/:id/documents', publicController.listChemicalDocuments);
publicRouter.get('/documents/:id', publicController.getDocumentById);
publicRouter.get('/documents/:id/file', publicController.getDocumentFile);

publicRouter.get('/training/employees', publicController.listTrainingEmployees);
publicRouter.get('/training/employees/:id', publicController.getTrainingEmployeeDetail);
