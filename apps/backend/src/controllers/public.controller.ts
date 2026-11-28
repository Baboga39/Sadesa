import type { NextFunction, Request, Response } from 'express';
import { parseUuidParam } from '../lib/errors.js';
import { parsePagination } from '../lib/pagination.js';
import { publicService } from '../services/public.service.js';

export const publicController = {
  async listChemicals(req: Request, res: Response, next: NextFunction) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const lang: 'EN' | 'VI' | undefined =
        req.query.lang === 'EN' || req.query.lang === 'VI'
          ? req.query.lang
          : undefined;
      const pagination = parsePagination(req, 10, false);

      const result = await publicService.listChemicals(pagination, { q, lang });
      res.setHeader('Cache-Control', 'public, max-age=30, must-revalidate');
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async getChemicalById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'chemical ID');
      const data = await publicService.getChemicalById(id);
      res.setHeader('Cache-Control', 'public, max-age=30, must-revalidate');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listChemicalDocuments(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'chemical ID');
      const data = await publicService.listChemicalDocuments(id);
      res.setHeader('Cache-Control', 'public, max-age=30, must-revalidate');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getDocumentById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'document ID');
      const data = await publicService.getDocumentById(id);
      res.setHeader('Cache-Control', 'public, max-age=30, must-revalidate');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getDocumentFile(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'document ID');
      const { stream, mimeType, fileSize, safeFilename, isPdf } =
        await publicService.getDocumentFileStream(id);

      const isDownload =
        !isPdf || req.query.download === '1' || req.query.download === 'true';

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Length', String(fileSize));
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename="${safeFilename}"`,
      );
      res.setHeader('Cache-Control', 'private, no-cache');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', 'sandbox');

      stream.on('error', (err) => {
        if (!res.headersSent) next(err);
        else res.destroy(err);
      });
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  },

  async listTrainingEmployees(req: Request, res: Response, next: NextFunction) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const department =
        typeof req.query.department === 'string'
          ? req.query.department.trim()
          : '';
      const pagination = parsePagination(req, 10, false);

      const result = await publicService.listTrainingEmployees(pagination, {
        q,
        department,
      });
      res.setHeader('Cache-Control', 'public, max-age=15, must-revalidate');
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async getTrainingEmployeeDetail(
    req: Request,
    res: Response,
    next: NextFunction,
  ) {
    try {
      const id = parseUuidParam(req.params.id, 'employee ID');
      const data = await publicService.getTrainingEmployeeDetail(id);
      res.setHeader('Cache-Control', 'public, max-age=15, must-revalidate');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
