import { describe, it, expect } from 'vitest';
import request from 'supertest';
import {
  ALL_ADMIN_PERMISSIONS,
  UpdateAdminUserStatusSchema,
  UpdatePublicUrlSchema,
} from '@msds/shared';
import { createApp } from '../src/app.js';
import { BadRequestError, parseUuidParam } from '../src/lib/errors.js';
import { buildPaginationMeta, parsePagination } from '../src/lib/pagination.js';
import { resolveEffectivePermissions } from '../src/middleware/auth.middleware.js';
import { buildCsvBuffer } from '../src/services/training-report.service.js';
import { computeSha256, generateStorageKey } from '../src/services/storage.service.js';

describe('Security & Core Utility Unit Tests (No DB Required)', () => {
  describe('UpdatePublicUrlSchema', () => {
    it('accepts valid http and https URLs', () => {
      expect(
        UpdatePublicUrlSchema.safeParse({ publicUrl: 'https://msds.sadesa.com' }).success,
      ).toBe(true);
      expect(
        UpdatePublicUrlSchema.safeParse({ publicUrl: 'http://localhost:5173' }).success,
      ).toBe(true);
    });

    it('rejects javascript:, data:, and ftp: URLs', () => {
      expect(
        UpdatePublicUrlSchema.safeParse({ publicUrl: 'javascript:alert(1)' }).success,
      ).toBe(false);
      expect(
        UpdatePublicUrlSchema.safeParse({ publicUrl: 'data:text/html,<script>alert(1)</script>' })
          .success,
      ).toBe(false);
      expect(
        UpdatePublicUrlSchema.safeParse({ publicUrl: 'ftp://example.com/file' }).success,
      ).toBe(false);
    });
  });

  describe('UpdateAdminUserStatusSchema', () => {
    it('accepts booleans and rejects string coercion', () => {
      expect(UpdateAdminUserStatusSchema.safeParse({ isActive: true }).success).toBe(true);
      expect(UpdateAdminUserStatusSchema.safeParse({ isActive: false }).success).toBe(true);
      expect(UpdateAdminUserStatusSchema.safeParse({ isActive: 'false' }).success).toBe(false);
      expect(UpdateAdminUserStatusSchema.safeParse({}).success).toBe(false);
    });
  });

  describe('parseUuidParam', () => {
    it('accepts a valid UUID and rejects malformed IDs with BadRequestError', () => {
      const valid = '123e4567-e89b-12d3-a456-426614174000';
      expect(parseUuidParam(valid, 'chemical ID')).toBe(valid);
      expect(() => parseUuidParam('not-a-uuid', 'chemical ID')).toThrow(BadRequestError);
      expect(() => parseUuidParam('', 'chemical ID')).toThrow(BadRequestError);
    });
  });

  describe('buildCsvBuffer (CSV Formula Injection Prevention)', () => {
    it('neutralizes leading =, +, -, @, tab, and CR characters', () => {
      const buf = buildCsvBuffer(
        ['Code', 'Name', 'Notes'],
        [
          ['EMP01', '=CMD("calc")', '+1+1'],
          ['EMP02', '-2+3', '@SUM(A1:A2)'],
        ],
      );
      const text = buf.toString('utf8');
      expect(text.startsWith('\uFEFF')).toBe(true);
      expect(text).toContain("'=CMD");
      expect(text).toContain("'+1+1");
      expect(text).toContain("'-2+3");
      expect(text).toContain("'@SUM(A1:A2)");
    });
  });

  describe('resolveEffectivePermissions', () => {
    it('grants all permissions to SUPER_ADMIN', () => {
      expect(resolveEffectivePermissions('SUPER_ADMIN', [])).toEqual(ALL_ADMIN_PERMISSIONS);
    });

    it('filters unknown permissions for ADMIN', () => {
      expect(
        resolveEffectivePermissions('ADMIN', ['CHEMICALS_MANAGE', 'FAKE_PERM']),
      ).toEqual(['CHEMICALS_MANAGE']);
    });
  });

  describe('parsePagination & buildPaginationMeta', () => {
    it('clamps limit to 100 and handles limit=all', () => {
      const clamped = parsePagination({ query: { page: '2', limit: '999' } } as never, 10);
      expect(clamped).toEqual({ isAll: false, page: 2, limit: 100, skip: 100 });

      const all = parsePagination({ query: { limit: 'all' } } as never, 10);
      expect(all).toEqual({ isAll: true, page: 1, limit: 0, skip: 0 });
      expect(buildPaginationMeta(all, 42)).toEqual({
        page: 1,
        limit: 42,
        total: 42,
        totalPages: 1,
      });

      const publicCapped = parsePagination({ query: { limit: 'all' } } as never, 10, false);
      expect(publicCapped).toEqual({ isAll: false, page: 1, limit: 200, skip: 0 });
    });
  });

  describe('Storage Helpers', () => {
    it('generates safe storage keys for pdf, doc, docx and deterministic sha256 checksums', () => {
      const key = generateStorageKey('chem-1', 'EN');
      expect(key).toMatch(/^msds\/chem-1\/en\/[0-9a-f-]+\.pdf$/);
      expect(generateStorageKey('chem-1', 'VI', 'docx')).toMatch(
        /^msds\/chem-1\/vi\/[0-9a-f-]+\.docx$/,
      );
      expect(generateStorageKey('chem-1', 'EN', 'doc')).toMatch(
        /^msds\/chem-1\/en\/[0-9a-f-]+\.doc$/,
      );
      expect(generateStorageKey('chem-1', 'EN', 'exe')).toMatch(
        /^msds\/chem-1\/en\/[0-9a-f-]+\.pdf$/,
      );
      expect(computeSha256(Buffer.from('hello'))).toBe(
        '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
      );
    });
  });

  describe('Express App Middleware & Route Guards (No DB Required)', () => {
    const app = createApp();

    it('returns 200 on /api/health with security headers', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ok');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('rejects malformed UUIDs with 400 BAD_REQUEST before hitting DB', async () => {
      const res = await request(app).get('/api/public/chemicals/not-a-uuid');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BAD_REQUEST');
    });

    it('rejects unauthenticated admin requests with 401 UNAUTHORIZED', async () => {
      const res = await request(app).get('/api/admin/employees');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 404 NOT_FOUND for unknown /api routes', async () => {
      const res = await request(app).get('/api/unknown-endpoint');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });
});
