import type { NextFunction, Request, Response } from 'express';
import {
  CreateAdminUserSchema,
  UpdateAdminUserSchema,
  UpdateAdminUserStatusSchema,
} from '@msds/shared';
import { parseUuidParam } from '../lib/errors.js';
import { parsePagination } from '../lib/pagination.js';
import { adminUsersService } from '../services/admin-users.service.js';

export const adminUsersController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePagination(req, 10);
      const result = await adminUsersService.list(pagination);
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const input = CreateAdminUserSchema.parse(req.body);
      const data = await adminUsersService.create(input, req.admin!);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'user ID');
      const input = UpdateAdminUserSchema.parse(req.body);
      const data = await adminUsersService.update(id, input, req.admin!);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'user ID');
      const { isActive } = UpdateAdminUserStatusSchema.parse(req.body);
      const data = await adminUsersService.updateStatus(id, isActive, req.admin!);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
