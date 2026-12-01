import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { errorHandler, NotFoundError } from './lib/errors.js';
import { publicRouter } from './routes/public.routes.js';
import { adminAuthRouter } from './routes/admin-auth.routes.js';
import { adminDashboardRouter } from './routes/admin-dashboard.routes.js';
import { adminChemicalsRouter } from './routes/admin-chemicals.routes.js';
import { adminDocumentsRouter } from './routes/admin-documents.routes.js';
import { adminQrRouter } from './routes/admin-qr.routes.js';
import { adminUsersRouter } from './routes/admin-users.routes.js';
import { adminEmployeesRouter } from './routes/admin-employees.routes.js';
import { adminTrainingRouter } from './routes/admin-training.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          workerSrc: ["'self'", 'blob:'],
          objectSrc: ["'self'", 'blob:'],
          frameSrc: ["'self'", 'blob:'],
          frameAncestors: ["'self'"],
        },
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  const publicRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many requests. Please slow down and try again shortly.',
      },
    },
  });

  const adminRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many admin requests. Please try again shortly.',
      },
    },
  });

  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/public', publicRateLimiter, publicRouter);
  app.use('/api/admin/auth', adminAuthRouter);
  app.use('/api/admin/dashboard', adminRateLimiter, adminDashboardRouter);
  app.use('/api/admin/chemicals', adminRateLimiter, adminChemicalsRouter);
  app.use('/api/admin/documents', adminRateLimiter, adminDocumentsRouter);
  app.use('/api/admin/users', adminRateLimiter, adminUsersRouter);
  app.use('/api/admin/employees', adminRateLimiter, adminEmployeesRouter);
  app.use('/api/admin/training', adminRateLimiter, adminTrainingRouter);
  app.use('/api/admin', adminRateLimiter, adminQrRouter);

  app.use('/api', (_req, _res, next) => {
    next(new NotFoundError('API endpoint not found'));
  });

  // Optional single-service mode (e.g. Render): serve built frontend SPA
  if (env.SERVE_FRONTEND === 'true') {
    const frontendDist = path.resolve(process.cwd(), '../frontend/dist');
    if (fs.existsSync(frontendDist)) {
      app.use(express.static(frontendDist));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(frontendDist, 'index.html'));
      });
    }
  }

  app.use(errorHandler);

  return app;
}
