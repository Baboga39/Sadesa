import type {
  BulkImportEmployeesInput,
  CreateEmployeeInput,
  UpdateEmployeeInput,
} from '@msds/shared';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import { buildPaginationMeta, type ParsedPagination } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from './audit.service.js';

function toDateOnlyIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const adminEmployeesService = {
  async listDepartments() {
    const rows = await prisma.employee.findMany({
      distinct: ['department'],
      select: { department: true },
      orderBy: { department: 'asc' },
    });
    return rows.map((r) => r.department);
  },

  async list(
    pagination: ParsedPagination,
    filters: { q?: string; department?: string; status?: string },
  ) {
    const where = {
      ...(filters.status === 'active' ? { isActive: true } : {}),
      ...(filters.status === 'inactive' ? { isActive: false } : {}),
      ...(filters.department ? { department: filters.department } : {}),
      ...(filters.q
        ? {
            OR: [
              { fullName: { contains: filters.q, mode: 'insensitive' as const } },
              { employeeCode: { contains: filters.q, mode: 'insensitive' as const } },
              { department: { contains: filters.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, activeCourses, items] = await Promise.all([
      prisma.employee.count({ where }),
      prisma.trainingCourse.findMany({
        where: { isActive: true },
        select: { id: true, targetDepartments: true },
      }),
      prisma.employee.findMany({
        where,
        orderBy: [{ employeeCode: 'asc' }],
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        include: {
          trainingRecords: {
            where: { course: { isActive: true } },
            select: { courseId: true },
          },
        },
      }),
    ]);

    return {
      data: items.map((e) => {
        const relevantCourseIds = new Set(
          activeCourses
            .filter(
              (c) =>
                c.targetDepartments.length === 0 ||
                c.targetDepartments.includes(e.department),
            )
            .map((c) => c.id),
        );
        const completedCount = e.trainingRecords.filter((r) =>
          relevantCourseIds.has(r.courseId),
        ).length;
        return {
          id: e.id,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          dateOfBirth: toDateOnlyIso(e.dateOfBirth),
          department: e.department,
          onboardDate: toDateOnlyIso(e.onboardDate),
          isActive: e.isActive,
          createdAt: e.createdAt.toISOString(),
          updatedAt: e.updatedAt.toISOString(),
          completedCount,
          totalActiveCourses: relevantCourseIds.size,
        };
      }),
      meta: buildPaginationMeta(pagination, total),
    };
  },

  async getById(id: string) {
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        trainingRecords: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    const allActiveCourses = await prisma.trainingCourse.findMany({
      where: { isActive: true },
      orderBy: [{ sessionDate: 'desc' }, { courseCode: 'asc' }],
    });

    const activeCourses = allActiveCourses.filter(
      (c) =>
        c.targetDepartments.length === 0 ||
        c.targetDepartments.includes(employee.department),
    );

    const recordMap = new Map(
      employee.trainingRecords.map((r) => [r.courseId, r]),
    );

    const courses = activeCourses.map((c) => {
      const rec = recordMap.get(c.id);
      return {
        courseId: c.id,
        courseCode: c.courseCode,
        title: c.title,
        description: c.description,
        category: c.category,
        trainer: c.trainer,
        sessionDate: c.sessionDate ? c.sessionDate.toISOString() : null,
        isMandatory: c.isMandatory,
        completed: Boolean(rec),
        completedAt: rec ? rec.completedAt.toISOString() : null,
        trainerName: rec?.trainerName ?? null,
        notes: rec?.notes ?? null,
      };
    });

    return {
      employee: {
        id: employee.id,
        employeeCode: employee.employeeCode,
        fullName: employee.fullName,
        dateOfBirth: toDateOnlyIso(employee.dateOfBirth),
        department: employee.department,
        onboardDate: toDateOnlyIso(employee.onboardDate),
        isActive: employee.isActive,
        createdAt: employee.createdAt.toISOString(),
        updatedAt: employee.updatedAt.toISOString(),
      },
      courses,
    };
  },

  async create(input: CreateEmployeeInput, adminId: string) {
    const existing = await prisma.employee.findUnique({
      where: { employeeCode: input.employeeCode },
    });
    if (existing) {
      throw new ConflictError(
        `Employee code "${input.employeeCode}" already exists.`,
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const employee = await tx.employee.create({
        data: {
          employeeCode: input.employeeCode,
          fullName: input.fullName,
          dateOfBirth: new Date(input.dateOfBirth),
          department: input.department,
          onboardDate: new Date(input.onboardDate),
          isActive: input.isActive ?? true,
          createdById: adminId,
          updatedById: adminId,
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'EMPLOYEE_CREATED',
          entityType: 'Employee',
          entityId: employee.id,
          description: `Created employee ${employee.fullName} (${employee.employeeCode})`,
          metadata: {
            employeeCode: employee.employeeCode,
            department: employee.department,
          },
        },
        tx,
      );

      return employee;
    });

    return {
      ...created,
      dateOfBirth: toDateOnlyIso(created.dateOfBirth),
      onboardDate: toDateOnlyIso(created.onboardDate),
    };
  },

  async bulkImport(input: BulkImportEmployeesInput, adminId: string) {
    const { items, skipDuplicates } = input;
    const normalizedBatchCodes = Array.from(
      new Set(items.map((i) => i.employeeCode.trim())),
    );
    const existingRows = await prisma.employee.findMany({
      where: { employeeCode: { in: normalizedBatchCodes } },
      select: { employeeCode: true },
    });
    const existingCodes = new Set(
      existingRows.map((e) => e.employeeCode.toLowerCase()),
    );

    const seenInBatch = new Set<string>();
    const toCreate: typeof items = [];
    const skipped: Array<{ employeeCode: string; reason: string }> = [];

    for (const item of items) {
      const key = item.employeeCode.toLowerCase();
      if (existingCodes.has(key) || seenInBatch.has(key)) {
        if (skipDuplicates) {
          skipped.push({
            employeeCode: item.employeeCode,
            reason: existingCodes.has(key)
              ? 'Already exists in database'
              : 'Duplicate code in import batch',
          });
          continue;
        }
        throw new ConflictError(
          `Duplicate employee code "${item.employeeCode}" found.`,
        );
      }
      seenInBatch.add(key);
      toCreate.push(item);
    }

    const createdCount = await prisma.$transaction(async (tx) => {
      const result =
        toCreate.length > 0
          ? await tx.employee.createMany({
              data: toCreate.map((item) => ({
                employeeCode: item.employeeCode.trim(),
                fullName: item.fullName,
                dateOfBirth: new Date(item.dateOfBirth),
                department: item.department,
                onboardDate: new Date(item.onboardDate),
                isActive: item.isActive ?? true,
                createdById: adminId,
                updatedById: adminId,
              })),
              skipDuplicates: true,
            })
          : { count: 0 };

      await recordAuditLog(
        {
          userId: adminId,
          action: 'EMPLOYEES_BULK_IMPORTED',
          entityType: 'Employee',
          entityId: 'bulk',
          description: `Bulk imported ${result.count} employee(s) (skipped ${skipped.length})`,
          metadata: {
            createdCount: result.count,
            skippedCount: skipped.length,
          },
        },
        tx,
      );

      return result.count;
    });

    return {
      createdCount,
      skippedCount: skipped.length,
      skipped,
    };
  },

  async update(id: string, input: UpdateEmployeeInput, adminId: string) {
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Employee not found');
    }

    if (input.employeeCode && input.employeeCode !== existing.employeeCode) {
      const conflict = await prisma.employee.findUnique({
        where: { employeeCode: input.employeeCode },
      });
      if (conflict) {
        throw new ConflictError(
          `Employee code "${input.employeeCode}" already exists.`,
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const emp = await tx.employee.update({
        where: { id },
        data: {
          ...(input.employeeCode !== undefined
            ? { employeeCode: input.employeeCode }
            : {}),
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.dateOfBirth !== undefined
            ? { dateOfBirth: new Date(input.dateOfBirth) }
            : {}),
          ...(input.department !== undefined
            ? { department: input.department }
            : {}),
          ...(input.onboardDate !== undefined
            ? { onboardDate: new Date(input.onboardDate) }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          updatedById: adminId,
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'EMPLOYEE_UPDATED',
          entityType: 'Employee',
          entityId: emp.id,
          description: `Updated employee ${emp.fullName} (${emp.employeeCode})`,
          metadata: { changes: input },
        },
        tx,
      );

      return emp;
    });

    return {
      ...updated,
      dateOfBirth: toDateOnlyIso(updated.dateOfBirth),
      onboardDate: toDateOnlyIso(updated.onboardDate),
    };
  },

  async updateStatus(id: string, isActive: boolean, adminId: string) {
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Employee not found');
    }

    return prisma.$transaction(async (tx) => {
      const emp = await tx.employee.update({
        where: { id },
        data: { isActive, updatedById: adminId },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: isActive ? 'EMPLOYEE_ACTIVATED' : 'EMPLOYEE_DEACTIVATED',
          entityType: 'Employee',
          entityId: emp.id,
          description: `${isActive ? 'Activated' : 'Deactivated'} employee ${emp.fullName} (${emp.employeeCode})`,
        },
        tx,
      );

      return emp;
    });
  },

  async remove(id: string, adminId: string) {
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Employee not found');
    }

    await prisma.$transaction(async (tx) => {
      await tx.employee.delete({ where: { id } });
      await recordAuditLog(
        {
          userId: adminId,
          action: 'EMPLOYEE_DELETED',
          entityType: 'Employee',
          entityId: id,
          description: `Deleted employee ${existing.fullName} (${existing.employeeCode})`,
        },
        tx,
      );
    });

    return { id };
  },

  async bulkRemove(ids: string[], adminId: string) {
    const existing = await prisma.employee.findMany({
      where: { id: { in: ids } },
      select: { id: true, employeeCode: true },
    });
    if (existing.length === 0) {
      return { deletedCount: 0 };
    }

    const foundIds = existing.map((e) => e.id);
    await prisma.$transaction(async (tx) => {
      await tx.employee.deleteMany({ where: { id: { in: foundIds } } });
      await recordAuditLog(
        {
          userId: adminId,
          action: 'EMPLOYEE_BULK_DELETED',
          entityType: 'Employee',
          entityId: foundIds[0],
          description: `Bulk deleted ${foundIds.length} employee(s)`,
          metadata: {
            deletedCount: foundIds.length,
            codes: existing.map((e) => e.employeeCode),
          },
        },
        tx,
      );
    });

    return { deletedCount: foundIds.length };
  },
};
