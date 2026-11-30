import type {
  BulkCourseAttendanceInput,
  CreateTrainingCourseInput,
  UpdateTrainingCourseInput,
  UpsertTrainingRecordInput,
} from '@msds/shared';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import { buildPaginationMeta, type ParsedPagination } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from './audit.service.js';
import {
  buildCsvBuffer,
  buildHistoryPdfDefinition,
  buildSummaryPdfDefinition,
  generatePdfBuffer,
  type HistoryReportRow,
  type SummaryReportRow,
} from './training-report.service.js';

export const adminTrainingService = {
  async listCourses(
    pagination: ParsedPagination,
    filters: { q?: string; status?: string },
  ) {
    const where = {
      ...(filters.status === 'active' ? { isActive: true } : {}),
      ...(filters.status === 'inactive' ? { isActive: false } : {}),
      ...(filters.q
        ? {
            OR: [
              { title: { contains: filters.q, mode: 'insensitive' as const } },
              { courseCode: { contains: filters.q, mode: 'insensitive' as const } },
              { category: { contains: filters.q, mode: 'insensitive' as const } },
              { trainer: { contains: filters.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, activeEmployees, items] = await Promise.all([
      prisma.trainingCourse.count({ where }),
      prisma.employee.findMany({
        where: { isActive: true },
        select: { id: true, department: true },
      }),
      prisma.trainingCourse.findMany({
        where,
        orderBy: [{ sessionDate: 'desc' }, { updatedAt: 'desc' }],
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        include: {
          trainingRecords: {
            where: { employee: { isActive: true } },
            select: { employee: { select: { id: true, department: true } } },
          },
        },
      }),
    ]);

    return {
      data: items.map((c) => {
        const targets = c.targetDepartments ?? [];
        const relevantEmpCount =
          targets.length === 0
            ? activeEmployees.length
            : activeEmployees.filter((e) => targets.includes(e.department))
                .length;
        const completedCount =
          targets.length === 0
            ? c.trainingRecords.length
            : c.trainingRecords.filter((r) =>
                targets.includes(r.employee.department),
              ).length;
        return {
          id: c.id,
          courseCode: c.courseCode,
          title: c.title,
          description: c.description,
          category: c.category,
          trainer: c.trainer,
          sessionDate: c.sessionDate ? c.sessionDate.toISOString() : null,
          isMandatory: c.isMandatory,
          isActive: c.isActive,
          targetDepartments: targets,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
          completedCount,
          totalActiveEmployees: relevantEmpCount,
        };
      }),
      meta: buildPaginationMeta(pagination, total),
    };
  },

  async createCourse(input: CreateTrainingCourseInput, adminId: string) {
    const existing = await prisma.trainingCourse.findUnique({
      where: { courseCode: input.courseCode },
    });
    if (existing) {
      throw new ConflictError(
        `Course code "${input.courseCode}" already exists.`,
      );
    }

    return prisma.$transaction(async (tx) => {
      const course = await tx.trainingCourse.create({
        data: {
          courseCode: input.courseCode,
          title: input.title,
          description: input.description ?? null,
          category: input.category ?? null,
          trainer: input.trainer ?? null,
          sessionDate: input.sessionDate ? new Date(input.sessionDate) : null,
          isMandatory: input.isMandatory ?? true,
          isActive: input.isActive ?? true,
          targetDepartments: input.targetDepartments ?? [],
          createdById: adminId,
          updatedById: adminId,
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'TRAINING_COURSE_CREATED',
          entityType: 'TrainingCourse',
          entityId: course.id,
          description: `Created training course ${course.title} (${course.courseCode})`,
          metadata: { courseCode: course.courseCode, title: course.title },
        },
        tx,
      );

      return course;
    });
  },

  async updateCourse(
    id: string,
    input: UpdateTrainingCourseInput,
    adminId: string,
  ) {
    const existing = await prisma.trainingCourse.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Training course not found');
    }

    if (input.courseCode && input.courseCode !== existing.courseCode) {
      const conflict = await prisma.trainingCourse.findUnique({
        where: { courseCode: input.courseCode },
      });
      if (conflict) {
        throw new ConflictError(
          `Course code "${input.courseCode}" already exists.`,
        );
      }
    }

    return prisma.$transaction(async (tx) => {
      const course = await tx.trainingCourse.update({
        where: { id },
        data: {
          ...(input.courseCode !== undefined
            ? { courseCode: input.courseCode }
            : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.trainer !== undefined ? { trainer: input.trainer } : {}),
          ...(input.sessionDate !== undefined
            ? {
                sessionDate: input.sessionDate
                  ? new Date(input.sessionDate)
                  : null,
              }
            : {}),
          ...(input.isMandatory !== undefined
            ? { isMandatory: input.isMandatory }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.targetDepartments !== undefined
            ? { targetDepartments: input.targetDepartments }
            : {}),
          updatedById: adminId,
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'TRAINING_COURSE_UPDATED',
          entityType: 'TrainingCourse',
          entityId: course.id,
          description: `Updated training course ${course.title} (${course.courseCode})`,
          metadata: { changes: input },
        },
        tx,
      );

      return course;
    });
  },

  async updateCourseStatus(id: string, isActive: boolean, adminId: string) {
    const existing = await prisma.trainingCourse.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Training course not found');
    }

    return prisma.$transaction(async (tx) => {
      const course = await tx.trainingCourse.update({
        where: { id },
        data: { isActive, updatedById: adminId },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: isActive
            ? 'TRAINING_COURSE_ACTIVATED'
            : 'TRAINING_COURSE_DEACTIVATED',
          entityType: 'TrainingCourse',
          entityId: course.id,
          description: `${isActive ? 'Activated' : 'Deactivated'} training course ${course.title} (${course.courseCode})`,
        },
        tx,
      );

      return course;
    });
  },

  async deleteCourse(id: string, adminId: string) {
    const existing = await prisma.trainingCourse.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Training course not found');
    }

    await prisma.$transaction(async (tx) => {
      await tx.trainingCourse.delete({ where: { id } });
      await recordAuditLog(
        {
          userId: adminId,
          action: 'TRAINING_COURSE_DELETED',
          entityType: 'TrainingCourse',
          entityId: id,
          description: `Deleted training course ${existing.title} (${existing.courseCode})`,
        },
        tx,
      );
    });

    return { id };
  },

  async bulkDeleteCourses(ids: string[], adminId: string) {
    const existing = await prisma.trainingCourse.findMany({
      where: { id: { in: ids } },
      select: { id: true, courseCode: true },
    });
    if (existing.length === 0) {
      return { deletedCount: 0 };
    }

    const foundIds = existing.map((c) => c.id);
    await prisma.$transaction(async (tx) => {
      await tx.trainingCourse.deleteMany({ where: { id: { in: foundIds } } });
      await recordAuditLog(
        {
          userId: adminId,
          action: 'TRAINING_COURSE_BULK_DELETED',
          entityType: 'TrainingCourse',
          entityId: foundIds[0],
          description: `Bulk deleted ${foundIds.length} training course(s)`,
          metadata: {
            deletedCount: foundIds.length,
            codes: existing.map((c) => c.courseCode),
          },
        },
        tx,
      );
    });

    return { deletedCount: foundIds.length };
  },

  async getCourseAttendance(id: string) {
    const course = await prisma.trainingCourse.findUnique({ where: { id } });
    if (!course) {
      throw new NotFoundError('Training course not found');
    }

    const [employees, records] = await Promise.all([
      prisma.employee.findMany({
        where: {
          isActive: true,
          ...(course.targetDepartments.length > 0
            ? { department: { in: course.targetDepartments } }
            : {}),
        },
        orderBy: [{ department: 'asc' }, { employeeCode: 'asc' }],
      }),
      prisma.trainingRecord.findMany({ where: { courseId: id } }),
    ]);

    const recordMap = new Map(records.map((r) => [r.employeeId, r]));

    return {
      course: {
        id: course.id,
        courseCode: course.courseCode,
        title: course.title,
        trainer: course.trainer,
        sessionDate: course.sessionDate
          ? course.sessionDate.toISOString()
          : null,
      },
      employees: employees.map((e) => {
        const rec = recordMap.get(e.id);
        return {
          employeeId: e.id,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          department: e.department,
          completed: Boolean(rec),
          completedAt: rec ? rec.completedAt.toISOString() : null,
          trainerName: rec?.trainerName ?? null,
          notes: rec?.notes ?? null,
        };
      }),
    };
  },

  async saveCourseAttendance(
    id: string,
    input: BulkCourseAttendanceInput,
    adminId: string,
  ) {
    const course = await prisma.trainingCourse.findUnique({ where: { id } });
    if (!course) {
      throw new NotFoundError('Training course not found');
    }

    const completedSet = new Set(input.completedEmployeeIds);
    const completedDate = input.completedAt
      ? new Date(input.completedAt)
      : new Date();

    await prisma.$transaction(async (tx) => {
      await tx.trainingRecord.deleteMany({
        where: {
          courseId: id,
          employee: { isActive: true },
          employeeId: { notIn: Array.from(completedSet) },
        },
      });

      for (const employeeId of completedSet) {
        await tx.trainingRecord.upsert({
          where: {
            employeeId_courseId: { employeeId, courseId: id },
          },
          update: {
            ...(input.completedAt ? { completedAt: completedDate } : {}),
            ...(input.trainerName !== undefined
              ? { trainerName: input.trainerName }
              : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
            recordedById: adminId,
          },
          create: {
            employeeId,
            courseId: id,
            completedAt: completedDate,
            trainerName: input.trainerName ?? course.trainer ?? null,
            notes: input.notes ?? null,
            recordedById: adminId,
          },
        });
      }

      await recordAuditLog(
        {
          userId: adminId,
          action: 'TRAINING_ATTENDANCE_UPDATED',
          entityType: 'TrainingCourse',
          entityId: id,
          description: `Updated attendance for ${course.title} (${course.courseCode}): ${completedSet.size} employee(s) marked completed`,
          metadata: { completedCount: completedSet.size },
        },
        tx,
      );
    });

    return { courseId: id, completedCount: completedSet.size };
  },

  async listRecords(
    pagination: ParsedPagination,
    filters: { q?: string; courseId?: string; employeeId?: string; department?: string },
  ) {
    const where = {
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(filters.employeeId ? { employeeId: filters.employeeId } : {}),
      ...(filters.department ? { employee: { department: filters.department } } : {}),
      ...(filters.q
        ? {
            OR: [
              { employee: { fullName: { contains: filters.q, mode: 'insensitive' as const } } },
              { employee: { employeeCode: { contains: filters.q, mode: 'insensitive' as const } } },
              { course: { title: { contains: filters.q, mode: 'insensitive' as const } } },
              { course: { courseCode: { contains: filters.q, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };

    const [total, records] = await Promise.all([
      prisma.trainingRecord.count({ where }),
      prisma.trainingRecord.findMany({
        where,
        orderBy: [{ completedAt: 'desc' }, { updatedAt: 'desc' }],
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              fullName: true,
              department: true,
              isActive: true,
            },
          },
          course: {
            select: {
              id: true,
              courseCode: true,
              title: true,
              category: true,
              isMandatory: true,
            },
          },
          recordedBy: { select: { username: true } },
        },
      }),
    ]);

    return {
      data: records.map((r) => ({
        id: r.id,
        employeeId: r.employeeId,
        courseId: r.courseId,
        completedAt: r.completedAt.toISOString(),
        trainerName: r.trainerName,
        notes: r.notes,
        recordedBy: r.recordedBy.username,
        employee: r.employee,
        course: r.course,
      })),
      meta: buildPaginationMeta(pagination, total),
    };
  },

  async upsertRecord(input: UpsertTrainingRecordInput, adminId: string) {
    const [employee, course] = await Promise.all([
      prisma.employee.findUnique({ where: { id: input.employeeId } }),
      prisma.trainingCourse.findUnique({ where: { id: input.courseId } }),
    ]);

    if (!employee) throw new NotFoundError('Employee not found');
    if (!course) throw new NotFoundError('Training course not found');

    if (!input.completed) {
      await prisma.$transaction(async (tx) => {
        await tx.trainingRecord.deleteMany({
          where: { employeeId: input.employeeId, courseId: input.courseId },
        });

        await recordAuditLog(
          {
            userId: adminId,
            action: 'TRAINING_RECORD_REMOVED',
            entityType: 'TrainingRecord',
            entityId: `${input.employeeId}:${input.courseId}`,
            description: `Marked ${employee.fullName} (${employee.employeeCode}) as NOT completed for ${course.title} (${course.courseCode})`,
          },
          tx,
        );
      });

      return {
        employeeId: input.employeeId,
        courseId: input.courseId,
        completed: false,
      };
    }

    const completedDate = input.completedAt
      ? new Date(input.completedAt)
      : new Date();

    const record = await prisma.$transaction(async (tx) => {
      const rec = await tx.trainingRecord.upsert({
        where: {
          employeeId_courseId: {
            employeeId: input.employeeId,
            courseId: input.courseId,
          },
        },
        update: {
          completedAt: completedDate,
          trainerName: input.trainerName ?? course.trainer ?? null,
          notes: input.notes ?? null,
          recordedById: adminId,
        },
        create: {
          employeeId: input.employeeId,
          courseId: input.courseId,
          completedAt: completedDate,
          trainerName: input.trainerName ?? course.trainer ?? null,
          notes: input.notes ?? null,
          recordedById: adminId,
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'TRAINING_RECORD_COMPLETED',
          entityType: 'TrainingRecord',
          entityId: rec.id,
          description: `Marked ${employee.fullName} (${employee.employeeCode}) as completed for ${course.title} (${course.courseCode})`,
        },
        tx,
      );

      return rec;
    });

    return {
      ...record,
      completed: true,
      completedAt: record.completedAt.toISOString(),
    };
  },

  async querySummaryReportData(filters: {
    q?: string;
    department?: string;
    status?: string;
  }): Promise<{ rows: SummaryReportRow[]; filterNote: string }> {
    const q = filters.q ?? '';
    const department = filters.department ?? '';
    const status = filters.status ?? 'all';

    const where = {
      ...(status === 'active' ? { isActive: true } : {}),
      ...(status === 'inactive' ? { isActive: false } : {}),
      ...(department ? { department } : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' as const } },
              { employeeCode: { contains: q, mode: 'insensitive' as const } },
              { department: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [employees, activeCourses] = await Promise.all([
      prisma.employee.findMany({
        where,
        orderBy: [{ employeeCode: 'asc' }],
        include: {
          trainingRecords: {
            where: { course: { isActive: true } },
            select: { courseId: true },
          },
        },
      }),
      prisma.trainingCourse.findMany({
        where: { isActive: true },
        orderBy: [{ courseCode: 'asc' }],
        select: {
          id: true,
          courseCode: true,
          title: true,
          targetDepartments: true,
        },
      }),
    ]);

    const rows: SummaryReportRow[] = employees.map((e) => {
      const completedIds = new Set(e.trainingRecords.map((r) => r.courseId));
      const completedTitles: string[] = [];
      const pendingTitles: string[] = [];
      for (const c of activeCourses) {
        if (
          c.targetDepartments.length > 0 &&
          !c.targetDepartments.includes(e.department)
        ) {
          continue;
        }
        const label = `${c.courseCode} - ${c.title}`;
        if (completedIds.has(c.id)) completedTitles.push(label);
        else pendingTitles.push(label);
      }
      return {
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        department: e.department,
        dateOfBirth: e.dateOfBirth.toISOString().slice(0, 10),
        onboardDate: e.onboardDate.toISOString().slice(0, 10),
        isActive: e.isActive,
        completedCount: completedTitles.length,
        totalCourses: completedTitles.length + pendingTitles.length,
        completedTitles,
        pendingTitles,
      };
    });

    const parts: string[] = [];
    if (q) parts.push(`Tìm kiếm="${q}"`);
    if (department) parts.push(`Phòng ban="${department}"`);
    if (status !== 'all') parts.push(`Trạng thái=${status}`);

    return {
      rows,
      filterNote: parts.length > 0 ? parts.join(', ') : 'Tất cả nhân viên',
    };
  },

  async buildSummaryCsv(filters: { q?: string; department?: string; status?: string }) {
    const { rows } = await this.querySummaryReportData(filters);
    return buildCsvBuffer(
      [
        'Mã nhân viên',
        'Họ và tên',
        'Phòng ban',
        'Ngày sinh',
        'Ngày onboard',
        'Trạng thái',
        'Đã hoàn thành',
        'Tổng số khóa',
        'Các khóa đã training',
        'Các khóa chưa training',
      ],
      rows.map((r) => [
        r.employeeCode,
        r.fullName,
        r.department,
        r.dateOfBirth,
        r.onboardDate,
        r.isActive ? 'Active' : 'Inactive',
        r.completedCount,
        r.totalCourses,
        r.completedTitles.join('; '),
        r.pendingTitles.join('; '),
      ]),
    );
  },

  async buildSummaryPdf(filters: { q?: string; department?: string; status?: string }) {
    const { rows, filterNote } = await this.querySummaryReportData(filters);
    return generatePdfBuffer(buildSummaryPdfDefinition(rows, filterNote));
  },

  async queryHistoryReportData(filters: {
    q?: string;
    courseId?: string;
    department?: string;
  }): Promise<{ rows: HistoryReportRow[]; filterNote: string }> {
    const q = filters.q ?? '';
    const courseId = filters.courseId ?? '';
    const department = filters.department ?? '';

    const where = {
      ...(courseId ? { courseId } : {}),
      ...(department ? { employee: { department } } : {}),
      ...(q
        ? {
            OR: [
              { employee: { fullName: { contains: q, mode: 'insensitive' as const } } },
              { employee: { employeeCode: { contains: q, mode: 'insensitive' as const } } },
              { course: { title: { contains: q, mode: 'insensitive' as const } } },
              { course: { courseCode: { contains: q, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };

    const records = await prisma.trainingRecord.findMany({
      where,
      orderBy: [{ completedAt: 'desc' }, { updatedAt: 'desc' }],
      include: {
        employee: {
          select: { employeeCode: true, fullName: true, department: true },
        },
        course: {
          select: { courseCode: true, title: true },
        },
        recordedBy: { select: { username: true } },
      },
    });

    const rows: HistoryReportRow[] = records.map((r) => ({
      employeeCode: r.employee.employeeCode,
      fullName: r.employee.fullName,
      department: r.employee.department,
      courseCode: r.course.courseCode,
      courseTitle: r.course.title,
      completedAt: r.completedAt.toISOString().slice(0, 10),
      recordedBy: r.recordedBy.username,
      notes: r.notes ?? '',
    }));

    const parts: string[] = [];
    if (q) parts.push(`Tìm kiếm="${q}"`);
    if (department) parts.push(`Phòng ban="${department}"`);
    if (courseId) parts.push('Khóa học đã lọc');

    return {
      rows,
      filterNote: parts.length > 0 ? parts.join(', ') : 'Tất cả lịch sử',
    };
  },

  async buildHistoryCsv(filters: { q?: string; courseId?: string; department?: string }) {
    const { rows } = await this.queryHistoryReportData(filters);
    return buildCsvBuffer(
      [
        'Mã nhân viên',
        'Họ và tên',
        'Phòng ban',
        'Mã khóa học',
        'Tên khóa training',
        'Ngày hoàn thành',
        'Người ghi nhận',
        'Ghi chú',
      ],
      rows.map((r) => [
        r.employeeCode,
        r.fullName,
        r.department,
        r.courseCode,
        r.courseTitle,
        r.completedAt,
        r.recordedBy,
        r.notes,
      ]),
    );
  },

  async buildHistoryPdf(filters: { q?: string; courseId?: string; department?: string }) {
    const { rows, filterNote } = await this.queryHistoryReportData(filters);
    return generatePdfBuffer(buildHistoryPdfDefinition(rows, filterNote));
  },
};
