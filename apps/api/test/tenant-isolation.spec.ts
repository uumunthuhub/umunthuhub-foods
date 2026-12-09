import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { TenantGuard } from '../src/common/tenant/tenant.guard.js';
import { TenancyService } from '../src/tenancy/tenancy.service.js';
import { MenuCategoriesService } from '../src/menu/menu-categories.service.js';
import { MenuItemsService } from '../src/menu/menu-items.service.js';
import { OrdersService } from '../src/orders/orders.service.js';
import { AuditService } from '../src/audit/audit.service.js';
import { UserRole } from '../src/auth/auth.types.js';

function createHttpContext(headers: Record<string, string>, user?: unknown): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ headers, user }),
    }),
  } as unknown as ExecutionContext;
}

describe('Cross-Tenant Isolation Suite', () => {
  it('TenantGuard blocks user from accessing a tenant they do not belong to', async () => {
    const prisma = {
      tenantMembership: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    };
    const guard = new TenantGuard(prisma as never);
    const ctx = createHttpContext(
      { 'x-tenant-id': 'tenant-B' },
      { id: 'user-tenant-A', role: UserRole.Vendor },
    );

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('TenancyService rejects branch updates across tenants', async () => {
    const prisma = {
      tenantMembership: {
        findUnique: vi.fn().mockResolvedValue({ isActive: true, role: 'owner' }),
      },
      branch: {
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn(),
      },
    };
    const service = new TenancyService(prisma as never);

    await expect(
      service.updateBranch(
        'tenant-A',
        'branch-1',
        { name: 'Hijacked Branch' },
        { id: 'user-A', email: 'a@example.com', role: UserRole.Vendor },
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.branch.update).not.toHaveBeenCalled();
  });

  it('MenuCategoriesService prevents reading or mutating categories from another tenant', async () => {
    const prisma = {
      menuCategory: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'cat-1',
          tenantId: 'tenant-B',
          restaurantId: 'rest-B',
          name: 'Mains',
          sortOrder: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    const service = new MenuCategoriesService(prisma as never);

    await expect(service.findById('cat-1', 'tenant-A')).rejects.toThrow(NotFoundException);
    await expect(service.update('cat-1', { name: 'Hacked' }, 'tenant-A')).rejects.toThrow(NotFoundException);
    await expect(service.remove('cat-1', 'tenant-A')).rejects.toThrow(NotFoundException);
    expect(prisma.menuCategory.update).not.toHaveBeenCalled();
    expect(prisma.menuCategory.delete).not.toHaveBeenCalled();
  });

  it('MenuItemsService prevents reading, toggling, or deleting items from another tenant', async () => {
    const prisma = {
      menuItem: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'item-1',
          tenantId: 'tenant-B',
          categoryId: 'cat-B',
          restaurantId: 'rest-B',
          name: 'Nsima & Chambo',
          description: null,
          price: 8500,
          imageUrl: null,
          isAvailable: true,
          customizations: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    const service = new MenuItemsService(prisma as never);

    await expect(service.findById('item-1', 'tenant-A')).rejects.toThrow(NotFoundException);
    await expect(service.toggleAvailability('item-1', false, 'tenant-A')).rejects.toThrow(NotFoundException);
    await expect(service.remove('item-1', 'tenant-A')).rejects.toThrow(NotFoundException);
    expect(prisma.menuItem.update).not.toHaveBeenCalled();
    expect(prisma.menuItem.delete).not.toHaveBeenCalled();
  });

  it('OrdersService prevents reading or updating orders across tenants', async () => {
    const prisma = {
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'order-1',
          tenantId: 'tenant-B',
          restaurantId: 'rest-B',
          customerId: 'cust-1',
          branchId: null,
          status: 'incoming',
          subtotal: 5000,
          deliveryFee: 500,
          taxAmount: 0,
          totalAmount: 5500,
          currency: 'MWK',
          deliveryAddress: {},
          notes: null,
          estimatedReadyAt: null,
          completedAt: null,
          cancelledAt: null,
          cancelReason: null,
          items: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        update: vi.fn(),
      },
    };
    const service = new OrdersService(prisma as never, { findById: vi.fn() } as never);

    await expect(service.findById('order-1', 'tenant-A')).rejects.toThrow(ForbiddenException);
    await expect(
      service.updateStatus('order-1', 'tenant-A', { status: 'accepted' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.order.update).not.toHaveBeenCalled();
  });

  it('AuditService filters query results strictly by tenantId', async () => {
    const prisma = {
      auditEvent: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };
    const service = new AuditService(prisma as never);

    await service.findAll({ tenantId: 'tenant-A' });

    expect(prisma.auditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-A' }),
      }),
    );
  });
});

