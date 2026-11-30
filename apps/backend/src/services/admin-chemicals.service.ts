import type {
  BulkImportChemicalsInput,
  CreateChemicalInput,
  UpdateChemicalInput,
} from '@msds/shared';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import { buildPaginationMeta, type ParsedPagination } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from './audit.service.js';
import { storageService } from './storage.service.js';

export const adminChemicalsService = {
  async list(
    pagination: ParsedPagination,
    filters: { q?: string; status?: string },
  ) {
    const where = {
      ...(filters.status === 'active' ? { isActive: true } : {}),
      ...(filters.status === 'inactive' ? { isActive: false } : {}),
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

    const [total, items] = await Promise.all([
      prisma.chemical.count({ where }),
      prisma.chemical.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        include: {
          documents: {
            where: { isCurrent: true, status: 'ACTIVE' },
            select: {
              id: true,
              language: true,
              version: true,
              revisionDate: true,
            },
          },
        },
      }),
    ]);

    return {
      data: items.map((item) => ({
        id: item.id,
        chemicalCode: item.chemicalCode,
        chemicalName: item.chemicalName,
        description: item.description,
        isActive: item.isActive,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        availableLanguages: item.documents.map((d) => d.language).sort(),
        currentDocuments: item.documents,
      })),
      meta: buildPaginationMeta(pagination, total),
    };
  },

  async create(input: CreateChemicalInput, adminId: string) {
    const existing = await prisma.chemical.findUnique({
      where: { chemicalCode: input.chemicalCode },
    });
    if (existing) {
      throw new ConflictError(
        `A chemical with code "${input.chemicalCode}" already exists.`,
      );
    }

    return prisma.$transaction(async (tx) => {
      const created = await tx.chemical.create({
        data: {
          chemicalCode: input.chemicalCode,
          chemicalName: input.chemicalName,
          description: input.description ?? null,
          isActive: input.isActive ?? true,
          createdById: adminId,
          updatedById: adminId,
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'CHEMICAL_CREATED',
          entityType: 'Chemical',
          entityId: created.id,
          description: `Created chemical ${created.chemicalName} (${created.chemicalCode})`,
        },
        tx,
      );

      return created;
    });
  },

  async bulkImport(input: BulkImportChemicalsInput, adminId: string) {
    const { items, skipDuplicates } = input;
    const seenCodes = new Set<string>();
    const uniqueItems: typeof items = [];
    const skipped: Array<{
      chemicalCode: string;
      chemicalName: string;
      reason: string;
    }> = [];

    for (const item of items) {
      const normalizedCode = item.chemicalCode.trim();
      if (seenCodes.has(normalizedCode.toLowerCase())) {
        skipped.push({
          chemicalCode: normalizedCode,
          chemicalName: item.chemicalName,
          reason: 'Duplicate code in import file',
        });
        continue;
      }
      seenCodes.add(normalizedCode.toLowerCase());
      uniqueItems.push({ ...item, chemicalCode: normalizedCode });
    }

    const existingChemicals = await prisma.chemical.findMany({
      where: {
        chemicalCode: { in: uniqueItems.map((i) => i.chemicalCode) },
      },
      select: { chemicalCode: true },
    });
    const existingSet = new Set(
      existingChemicals.map((c) => c.chemicalCode.toLowerCase()),
    );

    const toCreate = uniqueItems.filter((item) => {
      if (existingSet.has(item.chemicalCode.toLowerCase())) {
        skipped.push({
          chemicalCode: item.chemicalCode,
          chemicalName: item.chemicalName,
          reason: 'Chemical code already exists',
        });
        return false;
      }
      return true;
    });

    if (!skipDuplicates && skipped.length > 0) {
      throw new ConflictError(
        `${skipped.length} duplicate chemical code(s) found.`,
        skipped,
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const inserted = [];
      for (const item of toCreate) {
        const chem = await tx.chemical.create({
          data: {
            chemicalCode: item.chemicalCode,
            chemicalName: item.chemicalName,
            description: item.description ?? null,
            isActive: item.isActive ?? true,
            createdById: adminId,
            updatedById: adminId,
          },
        });
        inserted.push(chem);
      }

      if (inserted.length > 0) {
        await recordAuditLog(
          {
            userId: adminId,
            action: 'CHEMICALS_BULK_IMPORTED',
            entityType: 'Chemical',
            entityId: 'BULK',
            description: `Bulk imported ${inserted.length} chemical(s) (${skipped.length} skipped)`,
            metadata: {
              createdCount: inserted.length,
              skippedCount: skipped.length,
            },
          },
          tx,
        );
      }

      return inserted;
    });

    return {
      createdCount: created.length,
      skippedCount: skipped.length,
      created,
      skipped,
    };
  },

  async getById(id: string) {
    const chemical = await prisma.chemical.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, username: true } },
        updatedBy: { select: { id: true, username: true } },
        documents: {
          orderBy: [{ language: 'asc' }, { createdAt: 'desc' }],
          include: {
            uploadedBy: { select: { id: true, username: true } },
          },
        },
      },
    });

    if (!chemical) {
      throw new NotFoundError('Chemical not found');
    }

    return chemical;
  },

  async update(id: string, input: UpdateChemicalInput, adminId: string) {
    const existing = await prisma.chemical.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Chemical not found');
    }

    if (input.chemicalCode && input.chemicalCode !== existing.chemicalCode) {
      const duplicate = await prisma.chemical.findUnique({
        where: { chemicalCode: input.chemicalCode },
      });
      if (duplicate) {
        throw new ConflictError(
          `A chemical with code "${input.chemicalCode}" already exists.`,
        );
      }
    }

    return prisma.$transaction(async (tx) => {
      const chem = await tx.chemical.update({
        where: { id },
        data: {
          ...(input.chemicalCode !== undefined
            ? { chemicalCode: input.chemicalCode }
            : {}),
          ...(input.chemicalName !== undefined
            ? { chemicalName: input.chemicalName }
            : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          updatedById: adminId,
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'CHEMICAL_UPDATED',
          entityType: 'Chemical',
          entityId: chem.id,
          description: `Updated chemical ${chem.chemicalName} (${chem.chemicalCode})`,
        },
        tx,
      );

      return chem;
    });
  },

  async updateStatus(id: string, isActive: boolean, adminId: string) {
    const existing = await prisma.chemical.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Chemical not found');
    }

    return prisma.$transaction(async (tx) => {
      const chem = await tx.chemical.update({
        where: { id },
        data: { isActive, updatedById: adminId },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: isActive ? 'CHEMICAL_ACTIVATED' : 'CHEMICAL_DEACTIVATED',
          entityType: 'Chemical',
          entityId: chem.id,
          description: `${isActive ? 'Activated' : 'Deactivated'} chemical ${chem.chemicalName} (${chem.chemicalCode})`,
        },
        tx,
      );

      return chem;
    });
  },

  async bulkRemove(ids: string[], adminId: string) {
    const chemicals = await prisma.chemical.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        chemicalCode: true,
        chemicalName: true,
        documents: { select: { storageKey: true } },
      },
    });
    if (chemicals.length === 0) {
      return { deletedCount: 0 };
    }

    const foundIds = chemicals.map((c) => c.id);
    const storageKeys = chemicals.flatMap((c) => c.documents.map((d) => d.storageKey));

    await prisma.$transaction(async (tx) => {
      await tx.chemicalDocument.deleteMany({
        where: { chemicalId: { in: foundIds } },
      });
      await tx.chemical.deleteMany({
        where: { id: { in: foundIds } },
      });
      await recordAuditLog(
        {
          userId: adminId,
          action: 'CHEMICAL_BULK_DELETED',
          entityType: 'Chemical',
          entityId: foundIds[0],
          description: `Bulk deleted ${foundIds.length} chemical(s)`,
          metadata: {
            deletedCount: foundIds.length,
            codes: chemicals.map((c) => c.chemicalCode),
          },
        },
        tx,
      );
    });

    await Promise.all(storageKeys.map((key) => storageService.delete(key).catch(() => {})));
    return { deletedCount: foundIds.length };
  },
};
