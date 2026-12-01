import bcrypt from 'bcryptjs';
import type {
  AdminRole,
  CreateAdminUserInput,
  UpdateAdminUserInput,
} from '@msds/shared';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../lib/errors.js';
import { buildPaginationMeta, type ParsedPagination } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { resolveEffectivePermissions } from '../middleware/auth.middleware.js';
import { recordAuditLog } from './audit.service.js';

const USER_SELECT = {
  id: true,
  username: true,
  email: true,
  role: true,
  permissions: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const adminUsersService = {
  async list(pagination: ParsedPagination) {
    const [total, users] = await Promise.all([
      prisma.adminUser.count(),
      prisma.adminUser.findMany({
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
        ...(pagination.isAll
          ? {}
          : { skip: pagination.skip, take: pagination.limit }),
        select: USER_SELECT,
      }),
    ]);

    return {
      data: users.map((u) => ({
        ...u,
        effectivePermissions: resolveEffectivePermissions(u.role, u.permissions),
      })),
      meta: buildPaginationMeta(pagination, total),
    };
  },

  async create(
    input: CreateAdminUserInput,
    actor: { id: string; role: AdminRole },
  ) {
    if (input.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Only a Super Admin can create another Super Admin.');
    }

    const existing = await prisma.adminUser.findFirst({
      where: {
        OR: [{ username: input.username }, { email: input.email }],
      },
    });
    if (existing) {
      throw new ConflictError('A user with that username or email already exists.');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.adminUser.create({
        data: {
          username: input.username,
          email: input.email,
          passwordHash,
          role: input.role,
          permissions: input.permissions,
          isActive: input.isActive,
        },
        select: USER_SELECT,
      });

      await recordAuditLog(
        {
          userId: actor.id,
          action: 'ADMIN_USER_CREATED',
          entityType: 'AdminUser',
          entityId: user.id,
          description: `Created admin user ${user.username} (${user.role})`,
          metadata: {
            role: user.role,
            permissions: user.permissions,
          },
        },
        tx,
      );

      return user;
    });

    return {
      ...created,
      effectivePermissions: resolveEffectivePermissions(
        created.role,
        created.permissions,
      ),
    };
  },

  async update(
    id: string,
    input: UpdateAdminUserInput,
    actor: { id: string; role: AdminRole },
  ) {
    const target = await prisma.adminUser.findUnique({ where: { id } });
    if (!target) {
      throw new NotFoundError('User not found');
    }

    if (
      (target.role === 'SUPER_ADMIN' || input.role === 'SUPER_ADMIN') &&
      actor.role !== 'SUPER_ADMIN'
    ) {
      throw new ForbiddenError(
        'Only a Super Admin can modify or assign Super Admin accounts.',
      );
    }

    if (target.id === actor.id && input.isActive === false) {
      throw new BadRequestError('You cannot deactivate your own account.');
    }

    if (target.id === actor.id && input.role && input.role !== target.role) {
      throw new BadRequestError('You cannot change your own role.');
    }

    if (input.email && input.email !== target.email) {
      const dupEmail = await prisma.adminUser.findUnique({
        where: { email: input.email },
      });
      if (dupEmail) {
        throw new ConflictError('Email is already in use by another user.');
      }
    }

    const passwordHash =
      input.password && input.password.length >= 8
        ? await bcrypt.hash(input.password, 12)
        : undefined;

    const shouldRevokeTokens =
      Boolean(passwordHash) ||
      input.isActive === false ||
      input.role !== undefined ||
      input.permissions !== undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.adminUser.update({
        where: { id: target.id },
        data: {
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(passwordHash ? { passwordHash } : {}),
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(input.permissions !== undefined
            ? { permissions: input.permissions }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(shouldRevokeTokens ? { tokenVersion: { increment: 1 } } : {}),
        },
        select: USER_SELECT,
      });

      await recordAuditLog(
        {
          userId: actor.id,
          action: 'ADMIN_USER_UPDATED',
          entityType: 'AdminUser',
          entityId: user.id,
          description: `Updated permissions/profile for user ${user.username} (${user.role})`,
          metadata: {
            role: user.role,
            permissions: user.permissions,
            isActive: user.isActive,
          },
        },
        tx,
      );

      return user;
    });

    return {
      ...updated,
      effectivePermissions: resolveEffectivePermissions(
        updated.role,
        updated.permissions,
      ),
    };
  },

  async updateStatus(
    id: string,
    isActive: boolean,
    actor: { id: string; role: AdminRole },
  ) {
    const target = await prisma.adminUser.findUnique({ where: { id } });
    if (!target) {
      throw new NotFoundError('User not found');
    }
    if (target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenError(
        'Only a Super Admin can change the status of a Super Admin.',
      );
    }
    if (target.id === actor.id && !isActive) {
      throw new BadRequestError('You cannot deactivate your own account.');
    }

    return prisma.$transaction(async (tx) => {
      const user = await tx.adminUser.update({
        where: { id: target.id },
        data: { isActive },
        select: USER_SELECT,
      });

      await recordAuditLog(
        {
          userId: actor.id,
          action: isActive ? 'ADMIN_USER_ACTIVATED' : 'ADMIN_USER_DEACTIVATED',
          entityType: 'AdminUser',
          entityId: user.id,
          description: `${isActive ? 'Activated' : 'Deactivated'} user ${user.username}`,
        },
        tx,
      );

      return user;
    });
  },
};
