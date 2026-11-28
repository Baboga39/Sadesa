import type { NextFunction, Request, Response } from 'express';
import { LoginRequestSchema } from '@msds/shared';
import { adminAuthService } from '../services/admin-auth.service.js';

export const adminAuthController = {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const input = LoginRequestSchema.parse(req.body);
      const result = await adminAuthService.login(input);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminAuthService.logout(req.admin!.id, req.admin!.username);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  me(req: Request, res: Response) {
    res.json({ success: true, data: req.admin });
  },
};
