import { prisma } from '../lib/prisma.js';

export const adminDashboardService = {
  async getOverview(canViewAudit: boolean) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalChemicals,
      activeChemicals,
      totalDocuments,
      recentlyUpdatedCount,
      recentDocuments,
      recentChemicals,
      recentActivity,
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
    ]);

    return {
      stats: {
        totalChemicals,
        activeChemicals,
        totalDocuments,
        recentlyUpdated: recentlyUpdatedCount,
      },
      recentDocuments,
      recentChemicals,
      recentActivity,
    };
  },
};
