import { prisma } from '../lib/prisma.js';

export const adminDashboardService = {
  async getOverview(canViewAudit: boolean) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const now = new Date();
    const sixMonthsStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1),
    );

    const [
      totalChemicals,
      activeChemicals,
      totalDocuments,
      recentlyUpdatedCount,
      recentDocuments,
      recentChemicals,
      recentActivity,
      activeChemicalDocs,
      activeEmployees,
      activeCourses,
      recentDocsForTrend,
      recentTrainingsForTrend,
    ] = await Promise.all([
      prisma.chemical.count(),
      prisma.chemical.count({ where: { isActive: true } }),
      prisma.chemicalDocument.count(),
      prisma.chemicalDocument.count({
        where: { createdAt: { gte: thirtyDaysAgo } },
      }),
      prisma.chemicalDocument.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          language: true,
          version: true,
          revisionDate: true,
          status: true,
          isCurrent: true,
          createdAt: true,
          chemical: {
            select: {
              id: true,
              chemicalCode: true,
              chemicalName: true,
            },
          },
          uploadedBy: {
            select: { username: true },
          },
        },
      }),
      prisma.chemical.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          chemicalCode: true,
          chemicalName: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      canViewAudit
        ? prisma.auditLog.findMany({
            take: 8,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              action: true,
              entityType: true,
              description: true,
              createdAt: true,
              user: {
                select: { username: true },
              },
            },
          })
        : Promise.resolve([]),
      prisma.chemical.findMany({
        where: { isActive: true },
        select: {
          id: true,
          documents: {
            where: { isCurrent: true, status: 'ACTIVE' },
            select: { language: true },
          },
        },
      }),
      prisma.employee.findMany({
        where: { isActive: true },
        select: {
          id: true,
          department: true,
          trainingRecords: {
            where: { course: { isActive: true } },
            select: { courseId: true },
          },
        },
      }),
      prisma.trainingCourse.findMany({
        where: { isActive: true },
        select: { id: true, targetDepartments: true },
      }),
      prisma.chemicalDocument.findMany({
        where: { createdAt: { gte: sixMonthsStart } },
        select: { createdAt: true },
      }),
      prisma.trainingRecord.findMany({
        where: { completedAt: { gte: sixMonthsStart } },
        select: { completedAt: true },
      }),
    ]);

    // 1. MSDS coverage across active chemicals
    const msdsCoverage = { both: 0, enOnly: 0, viOnly: 0, missing: 0 };
    for (const chem of activeChemicalDocs) {
      const langs = new Set(chem.documents.map((d) => d.language));
      const hasEn = langs.has('EN');
      const hasVi = langs.has('VI');
      if (hasEn && hasVi) msdsCoverage.both++;
      else if (hasEn) msdsCoverage.enOnly++;
      else if (hasVi) msdsCoverage.viOnly++;
      else msdsCoverage.missing++;
    }

    // 2. Training completion by department
    const deptMap = new Map<
      string,
      { employeeCount: number; completed: number; required: number }
    >();
    let totalCompleted = 0;
    let totalRequired = 0;

    for (const emp of activeEmployees) {
      const relevantCourseIds = new Set(
        activeCourses
          .filter(
            (c) =>
              c.targetDepartments.length === 0 ||
              c.targetDepartments.includes(emp.department),
          )
          .map((c) => c.id),
      );
      const completed = emp.trainingRecords.filter((r) =>
        relevantCourseIds.has(r.courseId),
      ).length;
      const required = relevantCourseIds.size;

      totalCompleted += completed;
      totalRequired += required;

      const entry = deptMap.get(emp.department) ?? {
        employeeCount: 0,
        completed: 0,
        required: 0,
      };
      entry.employeeCount++;
      entry.completed += completed;
      entry.required += required;
      deptMap.set(emp.department, entry);
    }

    const departmentTraining = Array.from(deptMap.entries())
      .map(([department, v]) => ({
        department,
        employeeCount: v.employeeCount,
        completed: v.completed,
        required: v.required,
        rate: v.required > 0 ? Math.round((v.completed / v.required) * 100) : 0,
      }))
      .sort((a, b) => b.rate - a.rate || b.employeeCount - a.employeeCount);

    // 3. Monthly activity over the last 6 months
    const monthBuckets: Array<{ key: string; label: string; documents: number; trainings: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
      monthBuckets.push({ key, label, documents: 0, trainings: 0 });
    }
    const bucketIndex = new Map(monthBuckets.map((b) => [b.key, b]));

    for (const d of recentDocsForTrend) {
      const dt = d.createdAt;
      const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const b = bucketIndex.get(key);
      if (b) b.documents++;
    }
    for (const r of recentTrainingsForTrend) {
      const dt = r.completedAt;
      const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const b = bucketIndex.get(key);
      if (b) b.trainings++;
    }

    return {
      stats: {
        totalChemicals,
        activeChemicals,
        totalDocuments,
        recentlyUpdated: recentlyUpdatedCount,
        activeEmployees: activeEmployees.length,
        activeCourses: activeCourses.length,
        trainingCompletionRate:
          totalRequired > 0 ? Math.round((totalCompleted / totalRequired) * 100) : 0,
      },
      charts: {
        msdsCoverage,
        departmentTraining,
        monthlyActivity: monthBuckets.map(({ label, documents, trainings }) => ({
          month: label,
          documents,
          trainings,
        })),
      },
      recentDocuments,
      recentChemicals,
      recentActivity,
    };
  },
};
