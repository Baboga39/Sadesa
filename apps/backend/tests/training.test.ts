import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { ALL_ADMIN_PERMISSIONS } from '@msds/shared';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();

describe('Training Management API — Employees, Courses, Attendance & Public Lookup', () => {
  let adminToken = '';
  let restrictedToken = '';
  let adminId = '';
  let restrictedId = '';
  let employeeId = '';
  let course1Id = '';
  let course2Id = '';

  const suffix = Date.now();
  const empCode = `EMP-${suffix}`;
  const courseCode1 = `TRN1-${suffix}`;
  const courseCode2 = `TRN2-${suffix}`;

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    const admin = await prisma.adminUser.upsert({
      where: { username: 'vitest_training_admin' },
      update: {
        isActive: true,
        passwordHash,
        permissions: ALL_ADMIN_PERMISSIONS,
      },
      create: {
        username: 'vitest_training_admin',
        email: 'vitest_training_admin@sadesa.local',
        passwordHash,
        role: 'ADMIN',
        permissions: ALL_ADMIN_PERMISSIONS,
        isActive: true,
      },
    });
    adminId = admin.id;

    const restricted = await prisma.adminUser.upsert({
      where: { username: 'vitest_training_restricted' },
      update: {
        isActive: true,
        passwordHash,
        permissions: ['CHEMICALS_MANAGE'],
      },
      create: {
        username: 'vitest_training_restricted',
        email: 'vitest_training_restricted@sadesa.local',
        passwordHash,
        role: 'ADMIN',
        permissions: ['CHEMICALS_MANAGE'],
        isActive: true,
      },
    });
    restrictedId = restricted.id;

    const loginRes = await request(app)
      .post('/api/admin/auth/login')
      .send({ identifier: 'vitest_training_admin', password: 'TestPass123!' });
    adminToken = loginRes.body.data.token;

    const restrictedLogin = await request(app)
      .post('/api/admin/auth/login')
      .send({ identifier: 'vitest_training_restricted', password: 'TestPass123!' });
    restrictedToken = restrictedLogin.body.data.token;
  });

  afterAll(async () => {
    if (employeeId) {
      await prisma.employee.deleteMany({ where: { id: employeeId } });
    }
    if (course1Id || course2Id) {
      await prisma.trainingCourse.deleteMany({
        where: { id: { in: [course1Id, course2Id].filter(Boolean) } },
      });
    }
    await prisma.auditLog.deleteMany({
      where: { userId: { in: [adminId, restrictedId].filter(Boolean) } },
    });
    await prisma.adminUser.deleteMany({
      where: { id: { in: [adminId, restrictedId].filter(Boolean) } },
    });
    await prisma.$disconnect();
  });

  it('enforces TRAINING_MANAGE permission on employee creation', async () => {
    const res = await request(app)
      .post('/api/admin/employees')
      .set('Authorization', `Bearer ${restrictedToken}`)
      .send({
        employeeCode: empCode,
        fullName: 'Nguyen Van Test',
        dateOfBirth: '1995-04-10',
        department: 'Production',
        onboardDate: '2024-01-15',
      });

    expect(res.status).toBe(403);
  });

  it('creates an employee and rejects duplicate employeeCode', async () => {
    const res = await request(app)
      .post('/api/admin/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeCode: empCode,
        fullName: 'Nguyen Van Test',
        dateOfBirth: '1995-04-10',
        department: 'Production',
        onboardDate: '2024-01-15',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.employeeCode).toBe(empCode);
    expect(res.body.data.department).toBe('Production');
    employeeId = res.body.data.id;

    const dupRes = await request(app)
      .post('/api/admin/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeCode: empCode,
        fullName: 'Duplicate Person',
        dateOfBirth: '1996-01-01',
        department: 'QA',
        onboardDate: '2024-02-01',
      });

    expect(dupRes.status).toBe(409);
  });

  it('creates training courses and records attendance for one course', async () => {
    const c1 = await request(app)
      .post('/api/admin/training/courses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        courseCode: courseCode1,
        title: 'An toàn hóa chất cơ bản',
        trainer: 'HSE Team',
        isMandatory: true,
      });
    expect(c1.status).toBe(201);
    course1Id = c1.body.data.id;

    const c2 = await request(app)
      .post('/api/admin/training/courses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        courseCode: courseCode2,
        title: 'Phòng cháy chữa cháy',
        trainer: 'Safety Dept',
        isMandatory: true,
      });
    expect(c2.status).toBe(201);
    course2Id = c2.body.data.id;

    const attRes = await request(app)
      .post(`/api/admin/training/courses/${course1Id}/attendance`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        completedEmployeeIds: [employeeId],
        completedAt: '2026-11-01',
      });
    expect(attRes.status).toBe(200);
    expect(attRes.body.data.completedCount).toBe(1);
  });

  it('allows public QR lookup by employee name/code and separates completed vs pending courses', async () => {
    const searchRes = await request(app).get('/api/public/training/employees', {
    }).query({ q: empCode });

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.length).toBe(1);
    expect(searchRes.body.data[0].employeeCode).toBe(empCode);

    const detailRes = await request(app).get(
      `/api/public/training/employees/${employeeId}`,
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.employee.fullName).toBe('Nguyen Van Test');
    expect(
      detailRes.body.data.completedCourses.some(
        (c: { courseId: string }) => c.courseId === course1Id,
      ),
    ).toBe(true);
    expect(
      detailRes.body.data.pendingCourses.some(
        (c: { courseId: string }) => c.courseId === course2Id,
      ),
    ).toBe(true);
  });

  it('generates training lookup QR code pointing to /training', async () => {
    const qrRes = await request(app)
      .get('/api/admin/training-qr-code')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(qrRes.status).toBe(200);
    expect(qrRes.body.data.publicUrl).toMatch(/\/training$/);
    expect(qrRes.body.data.svg).toContain('<svg');
  });

  it('exports training summary and history reports as CSV and PDF', async () => {
    const summaryCsv = await request(app)
      .get('/api/admin/training/reports/summary.csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: empCode });
    expect(summaryCsv.status).toBe(200);
    expect(summaryCsv.headers['content-type']).toContain('text/csv');
    expect(summaryCsv.text).toContain('Nguyen Van Test');

    const summaryPdf = await request(app)
      .get('/api/admin/training/reports/summary.pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: empCode });
    expect(summaryPdf.status).toBe(200);
    expect(summaryPdf.headers['content-type']).toContain('application/pdf');
    expect(summaryPdf.body.slice(0, 4).toString()).toBe('%PDF');

    const historyCsv = await request(app)
      .get('/api/admin/training/reports/history.csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: empCode });
    expect(historyCsv.status).toBe(200);
    expect(historyCsv.headers['content-type']).toContain('text/csv');
    expect(historyCsv.text).toContain(courseCode1);

    const historyPdf = await request(app)
      .get('/api/admin/training/reports/history.pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ q: empCode });
    expect(historyPdf.status).toBe(200);
    expect(historyPdf.headers['content-type']).toContain('application/pdf');
    expect(historyPdf.body.slice(0, 4).toString()).toBe('%PDF');
  });

  it('filters relevant courses by employee department when targetDepartments is set', async () => {
    const updRes = await request(app)
      .put(`/api/admin/training/courses/${course2Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        targetDepartments: ['QA'],
      });
    expect(updRes.status).toBe(200);

    const detailRes = await request(app).get(
      `/api/public/training/employees/${employeeId}`,
    );
    expect(detailRes.status).toBe(200);
    // Employee is in Production, so course2 (assigned only to QA) should NOT appear in pendingCourses
    expect(
      detailRes.body.data.pendingCourses.some(
        (c: { courseId: string }) => c.courseId === course2Id,
      ),
    ).toBe(false);
    expect(
      detailRes.body.data.completedCourses.some(
        (c: { courseId: string }) => c.courseId === course1Id,
      ),
    ).toBe(true);
  });
});
