import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthenticatedUser, UserRole } from '../../auth/auth.types.js';

export interface TenantScopedRequest extends Request {
  user?: AuthenticatedUser;
  tenantId?: string;
  branchId?: string;
}

/**
 * Enforces tenant membership for tenant-scoped routes.
 * Platform administrators may target any active tenant via x-tenant-id.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantScopedRequest>();
    const rawTenantId = request.headers['x-tenant-id'];
    const tenantId =
      typeof rawTenantId === 'string' && rawTenantId.trim().length > 0
        ? rawTenantId.trim()
        : undefined;

    if (!tenantId) {
      throw new ForbiddenException('Missing x-tenant-id header');
    }

    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Authenticated user required for tenant access');
    }

    if (user.role === UserRole.Admin) {
      request.tenantId = tenantId;
      return true;
    }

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
        `User does not have active access to tenant ${tenantId}`,
      );
    }

    request.tenantId = tenantId;
    if (membership.branchId) {
      request.branchId = membership.branchId;
    }

    return true;
  }
}

