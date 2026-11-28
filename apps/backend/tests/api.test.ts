import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { ALL_ADMIN_PERMISSIONS } from '@msds/shared';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();

const MINIMAL_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\nxref\n0 3\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \ntrailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n116\n%%EOF\n',
  'ascii',
);

describe('Chemical MSDS Portal API — Business Rules & Security', () => {
  let activeAdminToken = '';
  let activeAdminId = '';
  let inactiveAdminId = '';
  let createdChemicalId = '';
  let firstDocId = '';
  let secondDocId = '';

  const testCode = `TEST-${Date.now()}`;

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    const activeAdmin = await prisma.adminUser.upsert({
      where: { username: 'vitest_admin' },
      update: {
        isActive: true,
        passwordHash,
        permissions: ALL_ADMIN_PERMISSIONS,
      },
      create: {
        username: 'vitest_admin',
        email: 'vitest_admin@sadesa.local',
        passwordHash,
        role: 'ADMIN',
        permissions: ALL_ADMIN_PERMISSIONS,
        isActive: true,
      },
    });
    activeAdminId = activeAdmin.id;

    const inactiveAdmin = await prisma.adminUser.upsert({
      where: { username: 'vitest_inactive' },
      update: { isActive: false, passwordHash },
      create: {
        username: 'vitest_inactive',
        email: 'vitest_inactive@sadesa.local',
        passwordHash,
        role: 'ADMIN',
        isActive: false,
      },
    });
    inactiveAdminId = inactiveAdmin.id;
  });

  afterAll(async () => {
    if (createdChemicalId) {
      await prisma.chemicalDocument.deleteMany({
        where: { chemicalId: createdChemicalId },
      });
      await prisma.chemical.deleteMany({
        where: { id: createdChemicalId },
      });
    }
    await prisma.auditLog.deleteMany({
      where: { userId: { in: [activeAdminId, inactiveAdminId] } },
    });
    await prisma.adminUser.deleteMany({
      where: { id: { in: [activeAdminId, inactiveAdminId] } },
    });
    await prisma.$disconnect();
  });

  describe('1. Authentication & Access Control', () => {
    it('rejects unauthenticated access to admin APIs', async () => {
      const res = await request(app).get('/api/admin/chemicals');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects invalid password', async () => {
      const res = await request(app)
        .post('/api/admin/auth/login')
        .send({ identifier: 'vitest_admin', password: 'WrongPassword' });
      expect(res.status).toBe(401);
    });

    it('rejects inactive administrator login', async () => {
      const res = await request(app)
        .post('/api/admin/auth/login')
        .send({ identifier: 'vitest_inactive', password: 'TestPass123!' });
      expect(res.status).toBe(401);
    });

    it('allows valid administrator login and returns JWT', async () => {
      const res = await request(app)
        .post('/api/admin/auth/login')
        .send({ identifier: 'vitest_admin', password: 'TestPass123!' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTypeOf('string');
      activeAdminToken = res.body.data.token;
    });
  });

  describe('2. Chemical Management', () => {
    it('creates a chemical', async () => {
      const res = await request(app)
        .post('/api/admin/chemicals')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .send({
          chemicalCode: testCode,
          chemicalName: 'VITEST SOLVENT X',
          description: 'Automated test chemical',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.chemicalCode).toBe(testCode);
      createdChemicalId = res.body.data.id;
    });

    it('rejects duplicate chemical code with 409 Conflict', async () => {
      const res = await request(app)
        .post('/api/admin/chemicals')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .send({
          chemicalCode: testCode,
          chemicalName: 'DUPLICATE CHEMICAL',
        });

      expect(res.status).toBe(409);
    });

    it('updates a chemical', async () => {
      const res = await request(app)
        .put(`/api/admin/chemicals/${createdChemicalId}`)
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .send({ chemicalName: 'VITEST SOLVENT UPDATED' });

      expect(res.status).toBe(200);
      expect(res.body.data.chemicalName).toBe('VITEST SOLVENT UPDATED');
    });
  });

  describe('3. Document Upload & Version Integrity', () => {
    it('rejects non-PDF files', async () => {
      const res = await request(app)
        .post('/api/admin/documents/upload')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .field('chemicalId', createdChemicalId)
        .field('language', 'EN')
        .field('version', '1')
        .field('revisionDate', '2025-01-10')
        .attach('file', Buffer.from('not a pdf'), {
          filename: 'bad.txt',
          contentType: 'text/plain',
        });

      expect(res.status).toBe(400);
    });

    it('uploads a valid PDF as v1 current', async () => {
      const res = await request(app)
        .post('/api/admin/documents/upload')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .field('chemicalId', createdChemicalId)
        .field('language', 'EN')
        .field('version', '1')
        .field('revisionDate', '2025-01-10')
        .attach('file', MINIMAL_PDF_BUFFER, {
          filename: 'test-v1.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.isCurrent).toBe(true);
      expect(res.body.data.status).toBe('ACTIVE');
      firstDocId = res.body.data.id;
    });

    it('does not deactivate existing current document when an upload fails validation', async () => {
      const res = await request(app)
        .post('/api/admin/documents/upload')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .field('chemicalId', createdChemicalId)
        .field('language', 'EN')
        .field('version', '2')
        .field('revisionDate', '2025-02-10')
        .attach('file', Buffer.from('FAKE_PDF_HEADER'), {
          filename: 'corrupt.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(400);

      const existing = await prisma.chemicalDocument.findUnique({
        where: { id: firstDocId },
      });
      expect(existing?.isCurrent).toBe(true);
      expect(existing?.status).toBe('ACTIVE');
    });

    it('uploads v2 and archives v1 while preserving history', async () => {
      const res = await request(app)
        .post('/api/admin/documents/upload')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .field('chemicalId', createdChemicalId)
        .field('language', 'EN')
        .field('version', '2')
        .field('revisionDate', '2025-03-10')
        .attach('file', MINIMAL_PDF_BUFFER, {
          filename: 'test-v2.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.isCurrent).toBe(true);
      secondDocId = res.body.data.id;

      const v1 = await prisma.chemicalDocument.findUnique({
        where: { id: firstDocId },
      });
      expect(v1?.isCurrent).toBe(false);
      expect(v1?.status).toBe('ARCHIVED');
    });
  });

  describe('4. Public Portal & QR Code', () => {
    it('searches active chemicals and shows available languages', async () => {
      const res = await request(app)
        .get('/api/public/chemicals')
        .query({ q: testCode });

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].availableLanguages).toEqual(['EN']);
    });

    it('exposes only current document on public portal and blocks archived version', async () => {
      const currentRes = await request(app).get(`/api/public/documents/${secondDocId}`);
      expect(currentRes.status).toBe(200);

      const archivedRes = await request(app).get(`/api/public/documents/${firstDocId}`);
      expect(archivedRes.status).toBe(404);

      const fileRes = await request(app).get(`/api/public/documents/${secondDocId}/file`);
      expect(fileRes.status).toBe(200);
      expect(fileRes.headers['content-type']).toContain('application/pdf');
    });

    it('hides chemical from public portal when deactivated', async () => {
      await request(app)
        .patch(`/api/admin/chemicals/${createdChemicalId}/status`)
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .send({ isActive: false });

      const res = await request(app).get(`/api/public/chemicals/${createdChemicalId}`);
      expect(res.status).toBe(404);
    });

    it('serves global QR code SVG and PNG pointing to permanent public URL', async () => {
      const qrRes = await request(app)
        .get('/api/admin/qr-code')
        .set('Authorization', `Bearer ${activeAdminToken}`);

      expect(qrRes.status).toBe(200);
      expect(qrRes.body.data.publicUrl).toBeTruthy();
      expect(qrRes.body.data.svg).toContain('<svg');

      const pngRes = await request(app)
        .get('/api/admin/qr-code/download?format=png')
        .set('Authorization', `Bearer ${activeAdminToken}`);
      expect(pngRes.status).toBe(200);
      expect(pngRes.headers['content-type']).toContain('image/png');
    });
  });

  describe('5. Bulk Chemical Import & Batch Multi-File MSDS Upload', () => {
    const bulkCode1 = `BULK-1-${Date.now()}`;
    const bulkCode2 = `BULK-2-${Date.now()}`;
    let bulkChemId = '';

    afterAll(async () => {
      if (bulkChemId) {
        await prisma.chemicalDocument.deleteMany({
          where: { chemicalId: bulkChemId },
        });
      }
      await prisma.chemical.deleteMany({
        where: { chemicalCode: { in: [bulkCode1, bulkCode2] } },
      });
    });

    it('bulk imports multiple chemicals and skips duplicates', async () => {
      const res = await request(app)
        .post('/api/admin/chemicals/bulk-import')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .send({
          items: [
            { chemicalCode: bulkCode1, chemicalName: 'BULK CHEM ONE' },
            { chemicalCode: bulkCode2, chemicalName: 'BULK CHEM TWO' },
            { chemicalCode: bulkCode1, chemicalName: 'DUPLICATE IN BATCH' },
          ],
          skipDuplicates: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.createdCount).toBe(2);
      expect(res.body.data.skippedCount).toBe(1);
      bulkChemId = res.body.data.created[0].id;
    });

    it('uploads multiple PDF files (EN + VI) for 1 chemical in a single batch', async () => {
      const itemsMeta = JSON.stringify([
        { language: 'EN', version: '1', revisionDate: '2025-04-01' },
        { language: 'VI', version: '1', revisionDate: '2025-04-01' },
      ]);

      const res = await request(app)
        .post('/api/admin/documents/upload-batch')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .field('chemicalId', bulkChemId)
        .field('items', itemsMeta)
        .attach('files', MINIMAL_PDF_BUFFER, {
          filename: 'bulk-en.pdf',
          contentType: 'application/pdf',
        })
        .attach('files', MINIMAL_PDF_BUFFER, {
          filename: 'bulk-vi.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.length).toBe(2);
      expect(res.body.data.map((d: { language: string }) => d.language).sort()).toEqual([
        'EN',
        'VI',
      ]);
    });
  });

  describe('6. Document Delete + Audit Log & User Permissions (RBAC)', () => {
    const limitedUsername = `limited_${Date.now()}`;
    let limitedUserId = '';

    afterAll(async () => {
      if (limitedUserId) {
        await prisma.auditLog.deleteMany({ where: { userId: limitedUserId } });
        await prisma.adminUser.deleteMany({ where: { id: limitedUserId } });
      }
    });

    it('deletes a document and records DOCUMENT_DELETED in audit_logs', async () => {
      const res = await request(app)
        .delete(`/api/admin/documents/${firstDocId}`)
        .set('Authorization', `Bearer ${activeAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.deletedId).toBe(firstDocId);

      const deletedDoc = await prisma.chemicalDocument.findUnique({
        where: { id: firstDocId },
      });
      expect(deletedDoc).toBeNull();

      const auditEntry = await prisma.auditLog.findFirst({
        where: {
          action: 'DOCUMENT_DELETED',
          entityId: firstDocId,
        },
      });
      expect(auditEntry).not.toBeNull();
    });

    it('creates a user with restricted permissions and enforces 403 on unauthorized actions', async () => {
      const createRes = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${activeAdminToken}`)
        .send({
          username: limitedUsername,
          email: `${limitedUsername}@sadesa.local`,
          password: 'LimitedPass123!',
          role: 'ADMIN',
          permissions: ['CHEMICALS_MANAGE'],
        });

      expect(createRes.status).toBe(201);
      limitedUserId = createRes.body.data.id;

      const loginRes = await request(app)
        .post('/api/admin/auth/login')
        .send({ identifier: limitedUsername, password: 'LimitedPass123!' });
      expect(loginRes.status).toBe(200);
      const limitedToken = loginRes.body.data.token;

      // Should be forbidden from deleting documents or managing users
      const delRes = await request(app)
        .delete(`/api/admin/documents/${secondDocId}`)
        .set('Authorization', `Bearer ${limitedToken}`);
      expect(delRes.status).toBe(403);

      const usersRes = await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${limitedToken}`);
      expect(usersRes.status).toBe(403);
    });
  });
});
