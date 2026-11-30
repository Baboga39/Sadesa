import { Router } from 'express';
import { adminTrainingController } from '../controllers/admin-training.controller.js';
import { requireAdmin, requirePermission } from '../middleware/auth.middleware.js';

export const adminTrainingRouter = Router();
adminTrainingRouter.use(requireAdmin, requirePermission('TRAINING_MANAGE'));

adminTrainingRouter.get('/courses', adminTrainingController.listCourses);
adminTrainingRouter.post('/courses', adminTrainingController.createCourse);
adminTrainingRouter.put('/courses/:id', adminTrainingController.updateCourse);
adminTrainingRouter.patch('/courses/:id/status', adminTrainingController.updateCourseStatus);
adminTrainingRouter.post('/courses/bulk-delete', adminTrainingController.bulkDeleteCourses);
adminTrainingRouter.delete('/courses/:id', adminTrainingController.deleteCourse);

adminTrainingRouter.get('/courses/:id/attendance', adminTrainingController.getCourseAttendance);
adminTrainingRouter.post('/courses/:id/attendance', adminTrainingController.saveCourseAttendance);

adminTrainingRouter.get('/records', adminTrainingController.listRecords);
adminTrainingRouter.put('/records', adminTrainingController.upsertRecord);

adminTrainingRouter.get('/reports/summary.csv', adminTrainingController.exportSummaryCsv);
adminTrainingRouter.get('/reports/summary.pdf', adminTrainingController.exportSummaryPdf);
adminTrainingRouter.get('/reports/history.csv', adminTrainingController.exportHistoryCsv);
adminTrainingRouter.get('/reports/history.pdf', adminTrainingController.exportHistoryPdf);
