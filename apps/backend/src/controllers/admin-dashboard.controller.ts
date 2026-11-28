import type { NextFunction, Request, Response } from 'express';
import { adminDashboardService } from '../services/admin-dashboard.service.js';

export const adminDashboardController = {
  async getOverview(req: Request, res: Response, next: NextFunction) {
    try {
      const canViewAudit =
        req.admin?.role === 'SUPER_ADMIN' ||
        Boolean(req.admin?.permissions.includes('AUDIT_VIEW'));
      const data = await adminDashboardService.getOverview(canViewAudit);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
