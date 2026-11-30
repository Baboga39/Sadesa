import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  DocumentLanguageSchema,
  UploadDocumentMetadataSchema,
} from '@msds/shared';
import { BadRequestError, parseBulkIds, parseUuidParam } from '../lib/errors.js';
import { parsePagination } from '../lib/pagination.js';
import { adminDocumentsService } from '../services/admin-documents.service.js';

const BatchUploadSchema = z.object({
  chemicalId: z.string().uuid('Invalid chemical ID'),
  items: z.array(
    z.object({
      language: DocumentLanguageSchema,
      version: z.string().trim().min(1, 'Version is required').max(30),
      revisionDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
        message: 'Invalid revision date',
      }),
      notes: z.string().trim().max(500).optional().nullable(),
    }),
  ),
});

export const adminDocumentsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const chemicalId =
        typeof req.query.chemicalId === 'string' ? req.query.chemicalId : undefined;
      const language: 'EN' | 'VI' | undefined =
        req.query.language === 'EN' || req.query.language === 'VI'
          ? req.query.language
          : undefined;
      const status: 'ACTIVE' | 'ARCHIVED' | 'INACTIVE' | undefined =
        req.query.status === 'ACTIVE' ||
        req.query.status === 'ARCHIVED' ||
        req.query.status === 'INACTIVE'
          ? req.query.status
          : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const pagination = parsePagination(req, 10);

      const result = await adminDocumentsService.list(pagination, {
        chemicalId,
        language,
        status,
        q,
      });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async uploadSingle(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.file) {
        throw new BadRequestError('A PDF file is required.');
      }
      const metadata = UploadDocumentMetadataSchema.parse(req.body);
      const data = await adminDocumentsService.uploadSingle(
        req.file,
        metadata,
        req.admin!.id,
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async uploadBatch(req: Request, res: Response, next: NextFunction) {
    try {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        throw new BadRequestError('Please select at least one PDF file.');
      }

      let parsedItems: unknown;
      try {
        parsedItems =
          typeof req.body.items === 'string'
            ? JSON.parse(req.body.items)
            : req.body.items;
      } catch {
        throw new BadRequestError('Invalid batch metadata payload.');
      }

      const payload = BatchUploadSchema.parse({
        chemicalId: req.body.chemicalId,
        items: parsedItems,
      });

      const data = await adminDocumentsService.uploadBatch(
        payload.chemicalId,
        files,
        payload.items,
        req.admin!.id,
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getChemicalHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const chemicalId = parseUuidParam(req.params.chemicalId, 'chemical ID');
      const data = await adminDocumentsService.getChemicalHistory(chemicalId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'document ID');
      const data = await adminDocumentsService.getById(id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async promoteToCurrent(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'document ID');
      const data = await adminDocumentsService.promoteToCurrent(id, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async download(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'document ID');
      const { stream, mimeType, fileSize, safeFilename } =
        await adminDocumentsService.getDownloadStream(id);

      const isInline = req.query.inline === '1' || req.query.inline === 'true';
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Length', String(fileSize));
      res.setHeader(
        'Content-Disposition',
        `${isInline ? 'inline' : 'attachment'}; filename="${safeFilename}"`,
      );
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

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'document ID');
      const data = await adminDocumentsService.remove(id, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async bulkRemove(req: Request, res: Response, next: NextFunction) {
    try {
      const ids = parseBulkIds(req.body);
      const data = await adminDocumentsService.bulkRemove(ids, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
