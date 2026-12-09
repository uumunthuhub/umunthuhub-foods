import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { AuthenticatedUser, UserRole } from '../auth.types.js';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator.js';
import { Permission, resolvePermissionsForRole } from '../permissions.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();

    const user = request.user;
    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    if (user.role === UserRole.Admin) {
      return true;
    }

    const rawTenantId = request.headers['x-tenant-id'];
    const tenantId =
      typeof rawTenantId === 'string' && rawTenantId.trim().length > 0
        ? rawTenantId.trim()
        : undefined;

    let effectiveRole: string = user.role;

    if (tenantId) {
      const membership = await this.prisma.tenantMembership.findUnique({
        where: {
          userId_tenantId: {
            userId: user.id,
            tenantId,
          },
        },
      });

      if (!membership || !membership.isActive) {
        throw new ForbiddenException(
          `No active membership for tenant ${tenantId}`,
        );
      }

      effectiveRole = membership.role;
    }

    const granted = resolvePermissionsForRole(effectiveRole);
    const missing = requiredPermissions.filter((p) => !granted.includes(p));

    if (missing.length > 0) {
      throw new ForbiddenException(
        `Missing required permissions: ${missing.join(', ')}`,
      );
    }

    return true;
  }
}

