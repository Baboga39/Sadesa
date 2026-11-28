import type { NextFunction, Request, Response } from 'express';
import { UpdatePublicUrlSchema } from '@msds/shared';
import { parsePagination } from '../lib/pagination.js';
import { adminQrService } from '../services/admin-qr.service.js';

export const adminQrController = {
  async getMsdsQr(_req: Request, res: Response, next: NextFunction) {
    try {
      const publicUrl = await adminQrService.getConfiguredPublicUrl();
      const svg = await adminQrService.generateQrSvg(publicUrl, 320);
      res.json({ success: true, data: { publicUrl, svg } });
    } catch (err) {
      next(err);
    }
  },

  async downloadMsdsQr(req: Request, res: Response, next: NextFunction) {
    try {
      const format = req.query.format === 'svg' ? 'svg' : 'png';
      const publicUrl = await adminQrService.getConfiguredPublicUrl();

      if (format === 'svg') {
        const svg = await adminQrService.generateQrSvg(publicUrl, 512);
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="chemical-msds-portal-qr.svg"',
        );
        res.send(svg);
        return;
      }

      const pngBuffer = await adminQrService.generateQrPng(publicUrl, 1024);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="chemical-msds-portal-qr.png"',
      );
      res.send(pngBuffer);
    } catch (err) {
      next(err);
    }
  },

  async getTrainingQr(_req: Request, res: Response, next: NextFunction) {
    try {
      const baseUrl = (await adminQrService.getConfiguredPublicUrl()).replace(/\/+$/, '');
      const trainingUrl = `${baseUrl}/training`;
      const svg = await adminQrService.generateQrSvg(trainingUrl, 320);
      res.json({ success: true, data: { publicUrl: trainingUrl, svg } });
    } catch (err) {
      next(err);
    }
  },

  async downloadTrainingQr(req: Request, res: Response, next: NextFunction) {
    try {
      const format = req.query.format === 'svg' ? 'svg' : 'png';
      const baseUrl = (await adminQrService.getConfiguredPublicUrl()).replace(/\/+$/, '');
      const trainingUrl = `${baseUrl}/training`;

      if (format === 'svg') {
        const svg = await adminQrService.generateQrSvg(trainingUrl, 512);
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="training-lookup-qr.svg"',
        );
        res.send(svg);
        return;
      }

      const pngBuffer = await adminQrService.generateQrPng(trainingUrl, 1024);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="training-lookup-qr.png"',
      );
      res.send(pngBuffer);
    } catch (err) {
      next(err);
    }
  },

  async getPublicUrl(_req: Request, res: Response, next: NextFunction) {
    try {
      const publicUrl = await adminQrService.getConfiguredPublicUrl();
      res.json({ success: true, data: { publicUrl } });
    } catch (err) {
      next(err);
    }
  },

  async updatePublicUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const { publicUrl } = UpdatePublicUrlSchema.parse(req.body);
      const normalized = await adminQrService.updatePublicUrl(publicUrl, req.admin!.id);
      res.json({ success: true, data: { publicUrl: normalized } });
    } catch (err) {
      next(err);
    }
  },

  async listAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePagination(req, 10);
      const action =
        typeof req.query.action === 'string' && req.query.action.trim()
          ? req.query.action.trim()
          : undefined;
      const q =
        typeof req.query.q === 'string' && req.query.q.trim()
          ? req.query.q.trim()
          : undefined;
      const result = await adminQrService.listAuditLogs(pagination, { action, q });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },
};
