import type { NextFunction, Request, Response } from 'express';
import {
  BulkImportEmployeesSchema,
  CreateEmployeeSchema,
  UpdateEmployeeSchema,
  UpdateEmployeeStatusSchema,
} from '@msds/shared';
import { parseBulkIds, parseUuidParam } from '../lib/errors.js';
import { parsePagination } from '../lib/pagination.js';
import { adminEmployeesService } from '../services/admin-employees.service.js';

export const adminEmployeesController = {
  async listDepartments(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminEmployeesService.listDepartments();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const department =
        typeof req.query.department === 'string'
          ? req.query.department.trim()
          : '';
      const status =
        typeof req.query.status === 'string' ? req.query.status : 'all';
      const pagination = parsePagination(req, 10);

      const result = await adminEmployeesService.list(pagination, {
        q,
        department,
        status,
      });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'employee ID');
      const data = await adminEmployeesService.getById(id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const input = CreateEmployeeSchema.parse(req.body);
      const data = await adminEmployeesService.create(input, req.admin!.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async bulkImport(req: Request, res: Response, next: NextFunction) {
    try {
      const input = BulkImportEmployeesSchema.parse(req.body);
      const data = await adminEmployeesService.bulkImport(input, req.admin!.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'employee ID');
      const input = UpdateEmployeeSchema.parse(req.body);
      const data = await adminEmployeesService.update(id, input, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'employee ID');
      const { isActive } = UpdateEmployeeStatusSchema.parse(req.body);
      const data = await adminEmployeesService.updateStatus(
        id,
        isActive,
        req.admin!.id,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'employee ID');
      const data = await adminEmployeesService.remove(id, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async bulkRemove(req: Request, res: Response, next: NextFunction) {
    try {
      const ids = parseBulkIds(req.body);
      const data = await adminEmployeesService.bulkRemove(ids, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
