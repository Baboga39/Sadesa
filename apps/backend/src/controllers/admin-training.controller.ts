import type { NextFunction, Request, Response } from 'express';
import {
  BulkCourseAttendanceSchema,
  CreateTrainingCourseSchema,
  UpdateTrainingCourseSchema,
  UpdateTrainingCourseStatusSchema,
  UpsertTrainingRecordSchema,
} from '@msds/shared';
import { parseBulkIds, parseUuidParam } from '../lib/errors.js';
import { parsePagination } from '../lib/pagination.js';
import { adminTrainingService } from '../services/admin-training.service.js';

export const adminTrainingController = {
  async listCourses(req: Request, res: Response, next: NextFunction) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const status =
        typeof req.query.status === 'string' ? req.query.status : 'all';
      const pagination = parsePagination(req, 10);
      const result = await adminTrainingService.listCourses(pagination, {
        q,
        status,
      });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async createCourse(req: Request, res: Response, next: NextFunction) {
    try {
      const input = CreateTrainingCourseSchema.parse(req.body);
      const data = await adminTrainingService.createCourse(input, req.admin!.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateCourse(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'course ID');
      const input = UpdateTrainingCourseSchema.parse(req.body);
      const data = await adminTrainingService.updateCourse(
        id,
        input,
        req.admin!.id,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateCourseStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'course ID');
      const { isActive } = UpdateTrainingCourseStatusSchema.parse(req.body);
      const data = await adminTrainingService.updateCourseStatus(
        id,
        isActive,
        req.admin!.id,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async deleteCourse(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'course ID');
      const data = await adminTrainingService.deleteCourse(id, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async bulkDeleteCourses(req: Request, res: Response, next: NextFunction) {
    try {
      const ids = parseBulkIds(req.body);
      const data = await adminTrainingService.bulkDeleteCourses(
        ids,
        req.admin!.id,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getCourseAttendance(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'course ID');
      const data = await adminTrainingService.getCourseAttendance(id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async saveCourseAttendance(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseUuidParam(req.params.id, 'course ID');
      const input = BulkCourseAttendanceSchema.parse(req.body);
      const data = await adminTrainingService.saveCourseAttendance(
        id,
        input,
        req.admin!.id,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listRecords(req: Request, res: Response, next: NextFunction) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const courseId =
        typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
      const employeeId =
        typeof req.query.employeeId === 'string'
          ? req.query.employeeId.trim()
          : '';
      const department =
        typeof req.query.department === 'string'
          ? req.query.department.trim()
          : '';
      const pagination = parsePagination(req, 20);
      const result = await adminTrainingService.listRecords(pagination, {
        q,
        courseId,
        employeeId,
        department,
      });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },

  async upsertRecord(req: Request, res: Response, next: NextFunction) {
    try {
      const input = UpsertTrainingRecordSchema.parse(req.body);
      const data = await adminTrainingService.upsertRecord(input, req.admin!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async exportSummaryCsv(req: Request, res: Response, next: NextFunction) {
    try {
      const csv = await adminTrainingService.buildSummaryCsv({
        q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
        department:
          typeof req.query.department === 'string'
            ? req.query.department.trim()
            : '',
        status: typeof req.query.status === 'string' ? req.query.status : 'all',
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="training-summary-report.csv"',
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  },

  async exportSummaryPdf(req: Request, res: Response, next: NextFunction) {
    try {
      const pdfBuffer = await adminTrainingService.buildSummaryPdf({
        q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
        department:
          typeof req.query.department === 'string'
            ? req.query.department.trim()
            : '',
        status: typeof req.query.status === 'string' ? req.query.status : 'all',
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="training-summary-report.pdf"',
      );
      res.send(pdfBuffer);
    } catch (err) {
      next(err);
    }
  },

  async exportHistoryCsv(req: Request, res: Response, next: NextFunction) {
    try {
      const csv = await adminTrainingService.buildHistoryCsv({
        q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
        courseId:
          typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '',
        department:
          typeof req.query.department === 'string'
            ? req.query.department.trim()
            : '',
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="training-history-report.csv"',
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  },

  async exportHistoryPdf(req: Request, res: Response, next: NextFunction) {
    try {
      const pdfBuffer = await adminTrainingService.buildHistoryPdf({
        q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
        courseId:
          typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '',
        department:
          typeof req.query.department === 'string'
            ? req.query.department.trim()
            : '',
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="training-history-report.pdf"',
      );
      res.send(pdfBuffer);
    } catch (err) {
      next(err);
    }
  },
};
