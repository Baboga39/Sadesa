import type { NextFunction, Request, Response } from 'express';
import {
  BulkImportChemicalsSchema,
  CreateChemicalSchema,
  UpdateChemicalSchema,
  UpdateChemicalStatusSchema,
} from '@msds/shared';
import { parseBulkIds, parseUuidParam } from '../lib/errors.js';
import { parsePagination } from '../lib/pagination.js';
import { adminChemicalsService } from '../services/admin-chemicals.service.js';

export const adminChemicalsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const status =
        typeof req.query.status === 'string' ? req.query.status : 'all';
      const pagination = parsePagination(req, 10);
      const result = await adminChemicalsService.list(pagination, { q, status });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const input = CreateChemicalSchema.parse(req.body);
      const data = await adminChemicalsService.create(input, req.admin!.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async bulkImport(req: Request, res: Response, next: NextFunction) {
    try {
      const input = BulkImportChemicalsSchema.parse(req.body);
      const data = await adminChemicalsService.bulkImport(input, req.admin!.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'chemical ID');
      const data = await adminChemicalsService.getById(id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'chemical ID');
      const input = UpdateChemicalSchema.parse(req.body);
      const data = await adminChemicalsService.update(id, input, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'chemical ID');
      const { isActive } = UpdateChemicalStatusSchema.parse(req.body);
      const data = await adminChemicalsService.updateStatus(
        id,
        isActive,
        req.admin!.id,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async bulkRemove(req: Request, res: Response, next: NextFunction) {
    try {
      const ids = parseBulkIds(req.body);
      const data = await adminChemicalsService.bulkRemove(ids, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
