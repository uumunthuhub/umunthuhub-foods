import { describe, it, expect, vi } from 'vitest';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { TenantContextService } from './tenant-context.service.js';
import { TenantGuard, TenantScopedRequest } from './tenant.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole } from '../../auth/auth.types.js';

function createContext(request: Partial<TenantScopedRequest>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('TenantContextService', () => {
  it('throws ForbiddenException when tenantId is missing', () => {
    const service = new TenantContextService();
    expect(() => service.requireTenantId()).toThrow(ForbiddenException);
  });

  it('returns scoped tenantId inside run()', () => {
    const service = new TenantContextService();
    const result = service.run({ tenantId: 'tenant-123' }, () =>
      service.requireTenantId(),
    );
    expect(result).toBe('tenant-123');
    expect(service.getTenantId()).toBeUndefined();
  });
});

describe('TenantGuard', () => {
  it('rejects requests without x-tenant-id header', async () => {
    const prisma = { tenantMembership: { findUnique: vi.fn() } } as unknown as PrismaService;
    const guard = new TenantGuard(prisma);

    await expect(
      guard.canActivate(
        createContext({
          headers: {},
          user: { id: 'u1', email: 'a@b.com', role: UserRole.Vendor },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows platform admins to access any tenant', async () => {
    const findUnique = vi.fn();
    const prisma = { tenantMembership: { findUnique } } as unknown as PrismaService;
    const guard = new TenantGuard(prisma);
    const req: Partial<TenantScopedRequest> = {
      headers: { 'x-tenant-id': 'tenant-1' },
      user: { id: 'admin-1', email: 'admin@umunthuhub.com', role: UserRole.Admin },
    };

    const allowed = await guard.canActivate(createContext(req));
    expect(allowed).toBe(true);
    expect(req.tenantId).toBe('tenant-1');
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('denies cross-tenant access when membership is missing or inactive', async () => {
    const prisma = {
      tenantMembership: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const guard = new TenantGuard(prisma);

    await expect(
      guard.canActivate(
        createContext({
          headers: { 'x-tenant-id': 'tenant-other' },
          user: { id: 'vendor-1', email: 'v@b.com', role: UserRole.Vendor },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows active tenant members and attaches tenantId and branchId', async () => {
    const prisma = {
      tenantMembership: {
        findUnique: vi.fn().mockResolvedValue({
          userId: 'vendor-1',
          tenantId: 'tenant-1',
          branchId: 'branch-1',
          isActive: true,
        }),
      },
    } as unknown as PrismaService;
    const guard = new TenantGuard(prisma);
    const req: Partial<TenantScopedRequest> = {
      headers: { 'x-tenant-id': 'tenant-1' },
      user: { id: 'vendor-1', email: 'v@b.com', role: UserRole.Vendor },
    };

    const allowed = await guard.canActivate(createContext(req));
    expect(allowed).toBe(true);
    expect(req.tenantId).toBe('tenant-1');
    expect(req.branchId).toBe('branch-1');
  });
});

