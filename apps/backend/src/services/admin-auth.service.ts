import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { LoginRequest } from '@msds/shared';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { resolveEffectivePermissions } from '../middleware/auth.middleware.js';
import { recordAuditLog } from './audit.service.js';

export const adminAuthService = {
  async login(input: LoginRequest) {
    const user = await prisma.adminUser.findFirst({
      where: {
        OR: [{ username: input.identifier }, { email: input.identifier }],
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid credentials or inactive account');
    }

    const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedError('Invalid credentials or inactive account');
    }

    const token = jwt.sign(
      { sub: user.id, role: user.role, tv: user.tokenVersion },
      env.JWT_SECRET,
      {
        algorithm: 'HS256',
        expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
      },
    );

    await recordAuditLog({
      userId: user.id,
      action: 'ADMIN_LOGIN',
      entityType: 'AdminUser',
      entityId: user.id,
      description: `Administrator ${user.username} logged in`,
    });

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        permissions: resolveEffectivePermissions(user.role, user.permissions),
      },
    };
  },

  async logout(adminId: string, username: string) {
    await prisma.$transaction(async (tx) => {
      await tx.adminUser.update({
        where: { id: adminId },
        data: { tokenVersion: { increment: 1 } },
      });
      await recordAuditLog(
        {
          userId: adminId,
          action: 'ADMIN_LOGOUT',
          entityType: 'AdminUser',
          entityId: adminId,
          description: `Administrator ${username} logged out`,
        },
        tx,
      );
    });

    return { message: 'Logged out successfully' };
  },
};
