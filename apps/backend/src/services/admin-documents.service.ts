import type { DocumentLanguage, DocumentStatus, UploadDocumentMetadata } from '@msds/shared';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import { buildPaginationMeta, type ParsedPagination } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from './audit.service.js';
import { computeSha256, generateStorageKey, storageService } from './storage.service.js';

const PDF_MIME = 'application/pdf';
const DOC_MIME = 'application/msword';
const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function isValidPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isValidDocxBuffer(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  return (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
      (buffer[2] === 0x05 && buffer[3] === 0x06))
  );
}

function isValidDocBuffer(buffer: Buffer): boolean {
  if (buffer.length < 8) return false;
  const oleHeader = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  return oleHeader.every((byte, idx) => buffer[idx] === byte);
}

function getExtensionFromMimeOrName(mimeType?: string | null, originalName?: string | null): string {
  if (mimeType === DOCX_MIME || originalName?.toLowerCase().endsWith('.docx')) {
    return 'docx';
  }
  if (mimeType === DOC_MIME || originalName?.toLowerCase().endsWith('.doc')) {
    return 'doc';
  }
  return 'pdf';
}

function validateAndDetectDocument(
  file: Express.Multer.File,
  errorMessage?: string,
): { extension: 'pdf' | 'doc' | 'docx'; mimeType: string } {
  const lowerName = file.originalname.toLowerCase();

  if (file.mimetype === PDF_MIME || lowerName.endsWith('.pdf')) {
    if (!isValidPdfBuffer(file.buffer)) {
      throw new BadRequestError(
        errorMessage ??
          'Invalid PDF file. Upload failed; your existing document remains unchanged.',
      );
    }
    return { extension: 'pdf', mimeType: PDF_MIME };
  }

  if (file.mimetype === DOCX_MIME || lowerName.endsWith('.docx')) {
    if (!isValidDocxBuffer(file.buffer)) {
      throw new BadRequestError(
        errorMessage ??
          'Invalid Word (.docx) file. Upload failed; your existing document remains unchanged.',
      );
    }
    return { extension: 'docx', mimeType: DOCX_MIME };
  }

  if (file.mimetype === DOC_MIME || lowerName.endsWith('.doc')) {
    if (!isValidDocBuffer(file.buffer)) {
      throw new BadRequestError(
        errorMessage ??
          'Invalid Word (.doc) file. Upload failed; your existing document remains unchanged.',
      );
    }
    return { extension: 'doc', mimeType: DOC_MIME };
  }

  throw new BadRequestError(
    errorMessage ?? 'Only PDF and Word (.pdf, .doc, .docx) files are supported.',
  );
}

export interface BatchItemInput {
  language: DocumentLanguage;
  version: string;
  revisionDate: string;
  notes?: string | null;
}

export const adminDocumentsService = {
  async list(
    pagination: ParsedPagination,
    filters: {
      chemicalId?: string;
      language?: DocumentLanguage;
      status?: DocumentStatus;
      q?: string;
    },
  ) {
    const where = {
      ...(filters.chemicalId ? { chemicalId: filters.chemicalId } : {}),
      ...(filters.language ? { language: filters.language } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.q
        ? {
            chemical: {
              OR: [
                { chemicalName: { contains: filters.q, mode: 'insensitive' as const } },
                { chemicalCode: { contains: filters.q, mode: 'insensitive' as const } },
              ],
            },
          }
        : {}),
    };

    const [total, documents] = await Promise.all([
      prisma.chemicalDocument.count({ where }),
      prisma.chemicalDocument.findMany({
        where,
        orderBy: [{ isCurrent: 'desc' }, { createdAt: 'desc' }],
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        include: {
          chemical: {
            select: {
              id: true,
              chemicalCode: true,
              chemicalName: true,
              isActive: true,
            },
          },
          uploadedBy: {
            select: { id: true, username: true },
          },
        },
      }),
    ]);

    return {
      data: documents,
      meta: buildPaginationMeta(pagination, total),
    };
  },

  async uploadSingle(
    file: Express.Multer.File,
    metadata: UploadDocumentMetadata,
    adminId: string,
  ) {
    const detected = validateAndDetectDocument(file);

    const chemical = await prisma.chemical.findUnique({
      where: { id: metadata.chemicalId },
    });
    if (!chemical) {
      throw new NotFoundError('Selected chemical not found');
    }

    const storageKey = generateStorageKey(
      chemical.id,
      metadata.language,
      detected.extension,
    );
    const checksum = computeSha256(file.buffer);

    await storageService.upload({
      buffer: file.buffer,
      storageKey,
      mimeType: detected.mimeType,
    });

    try {
      return await prisma.$transaction(async (tx) => {
        const previousCurrent = await tx.chemicalDocument.findFirst({
          where: {
            chemicalId: chemical.id,
            language: metadata.language,
            isCurrent: true,
          },
        });

        if (previousCurrent) {
          await tx.chemicalDocument.update({
            where: { id: previousCurrent.id },
            data: { isCurrent: false, status: 'ARCHIVED' },
          });
        }

        const doc = await tx.chemicalDocument.create({
          data: {
            chemicalId: chemical.id,
            language: metadata.language,
            version: metadata.version,
            revisionDate: new Date(metadata.revisionDate),
            originalFileName: file.originalname,
            storageKey,
            fileSize: file.size,
            mimeType: detected.mimeType,
            checksum,
            isCurrent: true,
            status: 'ACTIVE',
            notes: metadata.notes ?? null,
            uploadedById: adminId,
          },
          include: {
            chemical: {
              select: { id: true, chemicalCode: true, chemicalName: true },
            },
            uploadedBy: { select: { id: true, username: true } },
          },
        });

        await recordAuditLog(
          {
            userId: adminId,
            action: previousCurrent ? 'DOCUMENT_REPLACED' : 'DOCUMENT_UPLOADED',
            entityType: 'ChemicalDocument',
            entityId: doc.id,
            description: `${previousCurrent ? 'Replaced' : 'Uploaded'} ${metadata.language} MSDS v${metadata.version} for ${chemical.chemicalName} (${chemical.chemicalCode})`,
            metadata: {
              chemicalId: chemical.id,
              language: metadata.language,
              version: metadata.version,
              previousDocumentId: previousCurrent?.id ?? null,
            },
          },
          tx,
        );

        return doc;
      });
    } catch (err) {
      await storageService.delete(storageKey).catch(() => {});
      throw err;
    }
  },

  async uploadBatch(
    chemicalId: string,
    files: Express.Multer.File[],
    items: BatchItemInput[],
    adminId: string,
  ) {
    if (items.length !== files.length) {
      throw new BadRequestError('File count does not match metadata count.');
    }

    const seenLanguages = new Set<string>();
    for (const item of items) {
      if (seenLanguages.has(item.language)) {
        throw new BadRequestError(
          `Duplicate language "${item.language}" in batch. Upload at most one file per language at a time.`,
        );
      }
      seenLanguages.add(item.language);
    }

    const chemical = await prisma.chemical.findUnique({
      where: { id: chemicalId },
    });
    if (!chemical) {
      throw new NotFoundError('Selected chemical not found');
    }

    const detectedList = files.map((file) =>
      validateAndDetectDocument(
        file,
        `"${file.originalname}" is not a valid PDF or Word document. No documents were changed.`,
      ),
    );

    const uploadedKeys: string[] = [];
    try {
      const prepared = await Promise.all(
        files.map(async (file, index) => {
          const meta = items[index];
          const detected = detectedList[index];
          const storageKey = generateStorageKey(
            chemical.id,
            meta.language,
            detected.extension,
          );
          const checksum = computeSha256(file.buffer);

          await storageService.upload({
            buffer: file.buffer,
            storageKey,
            mimeType: detected.mimeType,
          });
          uploadedKeys.push(storageKey);

          return { file, meta, storageKey, checksum, mimeType: detected.mimeType };
        }),
      );

      return await prisma.$transaction(async (tx) => {
        const results = [];
        for (const entry of prepared) {
          const previousCurrent = await tx.chemicalDocument.findFirst({
            where: {
              chemicalId: chemical.id,
              language: entry.meta.language,
              isCurrent: true,
            },
          });

          if (previousCurrent) {
            await tx.chemicalDocument.update({
              where: { id: previousCurrent.id },
              data: { isCurrent: false, status: 'ARCHIVED' },
            });
          }

          const doc = await tx.chemicalDocument.create({
            data: {
              chemicalId: chemical.id,
              language: entry.meta.language,
              version: entry.meta.version,
              revisionDate: new Date(entry.meta.revisionDate),
              originalFileName: entry.file.originalname,
              storageKey: entry.storageKey,
              fileSize: entry.file.size,
              mimeType: entry.mimeType,
              checksum: entry.checksum,
              isCurrent: true,
              status: 'ACTIVE',
              notes: entry.meta.notes ?? null,
              uploadedById: adminId,
            },
            include: {
              chemical: {
                select: { id: true, chemicalCode: true, chemicalName: true },
              },
              uploadedBy: { select: { id: true, username: true } },
            },
          });

          await recordAuditLog(
            {
              userId: adminId,
              action: previousCurrent ? 'DOCUMENT_REPLACED' : 'DOCUMENT_UPLOADED',
              entityType: 'ChemicalDocument',
              entityId: doc.id,
              description: `${previousCurrent ? 'Replaced' : 'Uploaded'} ${entry.meta.language} MSDS v${entry.meta.version} for ${chemical.chemicalName} (${chemical.chemicalCode})`,
              metadata: {
                chemicalId: chemical.id,
                language: entry.meta.language,
                version: entry.meta.version,
                batch: true,
              },
            },
            tx,
          );

          results.push(doc);
        }
        return results;
      });
    } catch (err) {
      for (const key of uploadedKeys) {
        await storageService.delete(key).catch(() => {});
      }
      throw err;
    }
  },

  async getChemicalHistory(chemicalId: string) {
    const chemical = await prisma.chemical.findUnique({
      where: { id: chemicalId },
      select: { id: true, chemicalCode: true, chemicalName: true },
    });
    if (!chemical) {
      throw new NotFoundError('Chemical not found');
    }

    const documents = await prisma.chemicalDocument.findMany({
      where: { chemicalId: chemical.id },
      orderBy: [{ language: 'asc' }, { isCurrent: 'desc' }, { createdAt: 'desc' }],
      include: {
        uploadedBy: { select: { id: true, username: true } },
      },
    });

    return { chemical, documents };
  },

  async getById(id: string) {
    const doc = await prisma.chemicalDocument.findUnique({
      where: { id },
      include: {
        chemical: {
          select: { id: true, chemicalCode: true, chemicalName: true },
        },
        uploadedBy: { select: { id: true, username: true } },
      },
    });
    if (!doc) {
      throw new NotFoundError('Document not found');
    }
    return doc;
  },

  async promoteToCurrent(id: string, adminId: string) {
    const target = await prisma.chemicalDocument.findUnique({
      where: { id },
      include: {
        chemical: {
          select: { id: true, chemicalCode: true, chemicalName: true },
        },
      },
    });
    if (!target) {
      throw new NotFoundError('Document not found');
    }

    if (target.isCurrent && target.status === 'ACTIVE') {
      return target;
    }

    return prisma.$transaction(async (tx) => {
      await tx.chemicalDocument.updateMany({
        where: {
          chemicalId: target.chemicalId,
          language: target.language,
          isCurrent: true,
        },
        data: { isCurrent: false, status: 'ARCHIVED' },
      });

      const promoted = await tx.chemicalDocument.update({
        where: { id: target.id },
        data: { isCurrent: true, status: 'ACTIVE' },
        include: {
          chemical: {
            select: { id: true, chemicalCode: true, chemicalName: true },
          },
          uploadedBy: { select: { id: true, username: true } },
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'DOCUMENT_VERSION_ACTIVATED',
          entityType: 'ChemicalDocument',
          entityId: promoted.id,
          description: `Set ${promoted.language} MSDS v${promoted.version} as current for ${target.chemical.chemicalName} (${target.chemical.chemicalCode})`,
        },
        tx,
      );

      return promoted;
    });
  },

  async getDownloadStream(id: string) {
    const doc = await prisma.chemicalDocument.findUnique({
      where: { id },
      include: {
        chemical: { select: { chemicalCode: true, chemicalName: true } },
      },
    });
    if (!doc) {
      throw new NotFoundError('Document not found');
    }

    const stream = await storageService.getStream(doc.storageKey);
    const ext = getExtensionFromMimeOrName(doc.mimeType, doc.originalFileName);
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
    };
  },

  async remove(id: string, adminId: string) {
    const doc = await prisma.chemicalDocument.findUnique({
      where: { id },
      include: {
        chemical: {
          select: { id: true, chemicalCode: true, chemicalName: true },
        },
      },
    });
    if (!doc) {
      throw new NotFoundError('Document not found');
    }

    await prisma.$transaction(async (tx) => {
      await tx.chemicalDocument.delete({ where: { id: doc.id } });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'DOCUMENT_DELETED',
          entityType: 'ChemicalDocument',
          entityId: doc.id,
          description: `Deleted ${doc.language} MSDS v${doc.version} for ${doc.chemical.chemicalName} (${doc.chemical.chemicalCode})`,
          metadata: {
            chemicalId: doc.chemical.id,
            chemicalCode: doc.chemical.chemicalCode,
            chemicalName: doc.chemical.chemicalName,
            language: doc.language,
            version: doc.version,
            originalFileName: doc.originalFileName,
            wasCurrent: doc.isCurrent,
          },
        },
        tx,
      );
    });

    await storageService.delete(doc.storageKey).catch(() => {});
    return { deletedId: doc.id };
  },

  async bulkRemove(ids: string[], adminId: string) {
    const docs = await prisma.chemicalDocument.findMany({
      where: { id: { in: ids } },
      select: { id: true, storageKey: true, originalFileName: true },
    });
    if (docs.length === 0) {
      return { deletedCount: 0 };
    }

    const foundIds = docs.map((d) => d.id);
    await prisma.$transaction(async (tx) => {
      await tx.chemicalDocument.deleteMany({ where: { id: { in: foundIds } } });
      await recordAuditLog(
        {
          userId: adminId,
          action: 'DOCUMENT_BULK_DELETED',
          entityType: 'ChemicalDocument',
          entityId: foundIds[0],
          description: `Bulk deleted ${foundIds.length} document(s)`,
          metadata: { deletedCount: foundIds.length },
        },
        tx,
      );
    });

    await Promise.all(docs.map((d) => storageService.delete(d.storageKey).catch(() => {})));
    return { deletedCount: foundIds.length };
  },
};
