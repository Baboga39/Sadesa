import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
  ALL_ADMIN_PERMISSIONS,
  type AdminPermission,
  type AdminRole,
} from '@msds/shared';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

export interface AuthenticatedAdmin {
  id: string;
  username: string;
  email: string;
  role: AdminRole;
  permissions: AdminPermission[];
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

interface JwtPayload {
  sub: string;
  role: AdminRole;
  tv?: number;
}

export function resolveEffectivePermissions(
  role: AdminRole,
  storedPermissions: string[],
): AdminPermission[] {
  if (role === 'SUPER_ADMIN') {
    return [...ALL_ADMIN_PERMISSIONS];
  }
  return storedPermissions.filter((p): p is AdminPermission =>
    (ALL_ADMIN_PERMISSIONS as string[]).includes(p),
  );
}

export async function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

    if (!token) {
      throw new UnauthorizedError('Authentication token is required');
    }

    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, {
        algorithms: ['HS256'],
      }) as JwtPayload;
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token');
    }

    const user = await prisma.adminUser.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        permissions: true,
        isActive: true,
        tokenVersion: true,
      },
    });

    if (!user || !user.isActive || payload.tv !== user.tokenVersion) {
      throw new UnauthorizedError('Session expired or invalid authentication token');
    }

    req.admin = {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      permissions: resolveEffectivePermissions(user.role, user.permissions),
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      next(new UnauthorizedError());
      return;
    }
    if (!roles.includes(req.admin.role)) {
      next(new ForbiddenError('Insufficient permissions for this action'));
      return;
    }
    next();
  };
}

export function requirePermission(permission: AdminPermission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      next(new UnauthorizedError());
      return;
    }
    if (
      req.admin.role === 'SUPER_ADMIN' ||
      req.admin.permissions.includes(permission)
    ) {
      next();
      return;
    }
    next(
      new ForbiddenError(
        `Missing required permission: ${permission}`,
      ),
    );
  };
}
