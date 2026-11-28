import QRCode from 'qrcode';
import { env } from '../config/env.js';
import { buildPaginationMeta, type ParsedPagination } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from './audit.service.js';

const PUBLIC_URL_SETTING_KEY = 'PUBLIC_PORTAL_URL';

export const adminQrService = {
  async getConfiguredPublicUrl(): Promise<string> {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: PUBLIC_URL_SETTING_KEY },
    });
    return setting?.value || env.PUBLIC_PORTAL_URL;
  },

  async generateQrSvg(url: string, width = 320): Promise<string> {
    return QRCode.toString(url, {
      type: 'svg',
      margin: 2,
      width,
      color: { dark: '#111827', light: '#FFFFFF' },
    });
  },

  async generateQrPng(url: string, width = 1024): Promise<Buffer> {
    return QRCode.toBuffer(url, {
      type: 'png',
      margin: 2,
      width,
      color: { dark: '#111827', light: '#FFFFFF' },
    });
  },

  async updatePublicUrl(publicUrl: string, adminId: string): Promise<string> {
    const normalized = publicUrl.replace(/\/+$/, '');

    await prisma.$transaction(async (tx) => {
      await tx.systemSetting.upsert({
        where: { key: PUBLIC_URL_SETTING_KEY },
        update: {
          value: normalized,
          updatedById: adminId,
        },
        create: {
          key: PUBLIC_URL_SETTING_KEY,
          value: normalized,
          updatedById: adminId,
        },
      });

      await recordAuditLog(
        {
          userId: adminId,
          action: 'QR_PUBLIC_URL_UPDATED',
          entityType: 'SystemSetting',
          entityId: PUBLIC_URL_SETTING_KEY,
          description: `Updated global QR Code destination URL to ${normalized}`,
          metadata: { publicUrl: normalized },
        },
        tx,
      );
    });

    return normalized;
  },

  async listAuditLogs(
    pagination: ParsedPagination,
    filters: { action?: string; q?: string },
  ) {
    const where = {
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.q
        ? {
            OR: [
              { description: { contains: filters.q, mode: 'insensitive' as const } },
              { action: { contains: filters.q, mode: 'insensitive' as const } },
              { entityType: { contains: filters.q, mode: 'insensitive' as const } },
              {
                user: {
                  username: { contains: filters.q, mode: 'insensitive' as const },
                },
              },
            ],
          }
        : {}),
    };

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        include: {
          user: { select: { id: true, username: true, email: true } },
        },
      }),
    ]);

    return {
      data: logs,
      meta: buildPaginationMeta(pagination, total),
    };
  },
};
