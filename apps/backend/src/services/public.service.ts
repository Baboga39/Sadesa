import type { DocumentLanguage } from '@msds/shared';
import { NotFoundError } from '../lib/errors.js';
import { buildPaginationMeta, type ParsedPagination } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { storageService } from './storage.service.js';

export const publicService = {
  async listChemicals(
    pagination: ParsedPagination,
    filters: { q?: string; lang?: DocumentLanguage },
  ) {
    const where = {
      isActive: true,
      ...(filters.lang
        ? {
            documents: {
              some: {
                isCurrent: true,
                status: 'ACTIVE' as const,
                language: filters.lang,
              },
            },
          }
        : {}),
      ...(filters.q
        ? {
            OR: [
              { chemicalName: { contains: filters.q, mode: 'insensitive' as const } },
              { chemicalCode: { contains: filters.q, mode: 'insensitive' as const } },
              { description: { contains: filters.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, chemicals] = await Promise.all([
      prisma.chemical.count({ where }),
      prisma.chemical.findMany({
        where,
        orderBy: [{ chemicalName: 'asc' }],
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        select: {
          id: true,
          chemicalCode: true,
          chemicalName: true,
          description: true,
          updatedAt: true,
          documents: {
            where: { isCurrent: true, status: 'ACTIVE' },
            select: {
              language: true,
              revisionDate: true,
            },
          },
        },
      }),
    ]);

    const data = chemicals.map((c) => {
      const availableLanguages = Array.from(
        new Set(c.documents.map((d) => d.language)),
      ).sort();
      const latestRev = c.documents.reduce<Date | null>((max, d) => {
        if (!max || d.revisionDate > max) return d.revisionDate;
        return max;
      }, null);

      return {
        id: c.id,
        chemicalCode: c.chemicalCode,
        chemicalName: c.chemicalName,
        description: c.description,
        availableLanguages,
        lastUpdated: (latestRev ?? c.updatedAt).toISOString(),
      };
    });

    return {
      data,
      meta: buildPaginationMeta(pagination, total),
    };
  },

  async getChemicalById(id: string) {
    const chemical = await prisma.chemical.findFirst({
      where: { id, isActive: true },
      select: {
        id: true,
        chemicalCode: true,
        chemicalName: true,
        description: true,
        documents: {
          where: { isCurrent: true, status: 'ACTIVE' },
          orderBy: { language: 'asc' },
          select: {
            id: true,
            chemicalId: true,
            language: true,
            version: true,
            revisionDate: true,
            fileSize: true,
            originalFileName: true,
            mimeType: true,
          },
        },
      },
    });

    if (!chemical) {
      throw new NotFoundError('Chemical not found');
    }

    return {
      id: chemical.id,
      chemicalCode: chemical.chemicalCode,
      chemicalName: chemical.chemicalName,
      description: chemical.description,
      documents: chemical.documents.map((d) => ({
        ...d,
        revisionDate: d.revisionDate.toISOString(),
      })),
    };
  },

  async listChemicalDocuments(chemicalId: string) {
    const chemical = await prisma.chemical.findFirst({
      where: { id: chemicalId, isActive: true },
      select: { id: true },
    });

    if (!chemical) {
      throw new NotFoundError('Chemical not found');
    }

    const docs = await prisma.chemicalDocument.findMany({
      where: {
        chemicalId: chemical.id,
        isCurrent: true,
        status: 'ACTIVE',
      },
      orderBy: { language: 'asc' },
      select: {
        id: true,
        chemicalId: true,
        language: true,
        version: true,
        revisionDate: true,
        fileSize: true,
        originalFileName: true,
        mimeType: true,
      },
    });

    return docs.map((d) => ({
      ...d,
      revisionDate: d.revisionDate.toISOString(),
    }));
  },

  async getDocumentById(id: string) {
    const doc = await prisma.chemicalDocument.findFirst({
      where: {
        id,
        isCurrent: true,
        status: 'ACTIVE',
        chemical: { isActive: true },
      },
      select: {
        id: true,
        chemicalId: true,
        language: true,
        version: true,
        revisionDate: true,
        fileSize: true,
        originalFileName: true,
        mimeType: true,
        chemical: {
          select: {
            id: true,
            chemicalCode: true,
            chemicalName: true,
          },
        },
      },
    });

    if (!doc) {
      throw new NotFoundError(
        'This document is currently unavailable. Please contact the administrator.',
      );
    }

    return {
      ...doc,
      revisionDate: doc.revisionDate.toISOString(),
    };
  },

  async getDocumentFileStream(id: string) {
    const doc = await prisma.chemicalDocument.findFirst({
      where: {
        id,
        isCurrent: true,
        status: 'ACTIVE',
        chemical: { isActive: true },
      },
      select: {
        id: true,
        storageKey: true,
        originalFileName: true,
        mimeType: true,
        fileSize: true,
        chemical: {
          select: {
            chemicalCode: true,
            chemicalName: true,
          },
        },
        language: true,
        version: true,
      },
    });

    if (!doc) {
      throw new NotFoundError(
        'This document is currently unavailable. Please contact the administrator.',
      );
    }

    const stream = await storageService.getStream(doc.storageKey);
    const ext =
      doc.mimeType ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      doc.originalFileName.toLowerCase().endsWith('.docx')
        ? 'docx'
        : doc.mimeType === 'application/msword' ||
            doc.originalFileName.toLowerCase().endsWith('.doc')
          ? 'doc'
          : 'pdf';
    const safeFilename =
      `${doc.chemical.chemicalCode}-${doc.chemical.chemicalName}-${doc.language}-v${doc.version}.${ext}`.replace(
        /[^a-zA-Z0-9._-]/g,
        '_',
      );

    return {
      stream,
      mimeType: doc.mimeType || 'application/pdf',
      fileSize: doc.fileSize,
      safeFilename,
      isPdf: ext === 'pdf',
    };
  },

  async listTrainingEmployees(
    pagination: ParsedPagination,
    filters: { q?: string; department?: string },
  ) {
    const where = {
      isActive: true,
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

    const [total, activeCourses, employees] = await Promise.all([
      prisma.employee.count({ where }),
      prisma.trainingCourse.findMany({
        where: { isActive: true },
        select: { id: true, targetDepartments: true },
      }),
      prisma.employee.findMany({
        where,
        orderBy: [{ fullName: 'asc' }, { employeeCode: 'asc' }],
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        select: {
          id: true,
          employeeCode: true,
          fullName: true,
          dateOfBirth: true,
          department: true,
          onboardDate: true,
          trainingRecords: {
            where: { course: { isActive: true } },
            select: { courseId: true },
          },
        },
      }),
    ]);

    return {
      data: employees.map((e) => {
        const relevantIds = new Set(
          activeCourses
            .filter(
              (c) =>
                c.targetDepartments.length === 0 ||
                c.targetDepartments.includes(e.department),
            )
            .map((c) => c.id),
        );
        const completedCount = e.trainingRecords.filter((r) =>
          relevantIds.has(r.courseId),
        ).length;
        return {
          id: e.id,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          dateOfBirth: `${e.dateOfBirth.getUTCFullYear()}-**-**`,
          department: e.department,
          onboardDate: e.onboardDate.toISOString().slice(0, 10),
          completedCount,
          totalCourses: relevantIds.size,
        };
      }),
      meta: buildPaginationMeta(pagination, total),
    };
  },

  async getTrainingEmployeeDetail(id: string) {
    const employee = await prisma.employee.findFirst({
      where: { id, isActive: true },
      include: {
        trainingRecords: {
          where: { course: { isActive: true } },
        },
      },
    });

    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    const allActiveCourses = await prisma.trainingCourse.findMany({
      where: { isActive: true },
      orderBy: [
        { isMandatory: 'desc' },
        { sessionDate: 'desc' },
        { courseCode: 'asc' },
      ],
    });

    const activeCourses = allActiveCourses.filter(
      (c) =>
        c.targetDepartments.length === 0 ||
        c.targetDepartments.includes(employee.department),
    );

    const recordMap = new Map(
      employee.trainingRecords.map((r) => [r.courseId, r]),
    );

    const completedCourses = [];
    const pendingCourses = [];

    for (const c of activeCourses) {
      const rec = recordMap.get(c.id);
      const item = {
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
        trainerName: rec?.trainerName ?? c.trainer ?? null,
        notes: rec?.notes ?? null,
      };
      if (rec) {
        completedCourses.push(item);
      } else {
        pendingCourses.push(item);
      }
    }

    return {
      employee: {
        id: employee.id,
        employeeCode: employee.employeeCode,
        fullName: employee.fullName,
        dateOfBirth: employee.dateOfBirth.toISOString().slice(0, 10),
        department: employee.department,
        onboardDate: employee.onboardDate.toISOString().slice(0, 10),
      },
      summary: {
        completedCount: completedCourses.length,
        pendingCount: pendingCourses.length,
        totalCourses: activeCourses.length,
      },
      completedCourses,
      pendingCourses,
    };
  },
};
