import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EnterpriseService } from './enterprise.service.js';

function makePrisma() {
  return {
    branch: { findUnique: vi.fn(), findMany: vi.fn() },
    menuItem: { findUnique: vi.fn(), findMany: vi.fn() },
    branchMenuOverride: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    ingredient: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    stockTransfer: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    stockMovement: { create: vi.fn() },
    order: { findMany: vi.fn() },
  };
}

describe('EnterpriseService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: EnterpriseService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new EnterpriseService(prisma as never, audit as never);
  });

  it('merges branch menu overrides onto tenant menu items', async () => {
    prisma.branch.findUnique.mockResolvedValue({ id: 'br-1', tenantId: 'tenant-1' });
    prisma.menuItem.findMany.mockResolvedValue([
      { id: 'mi-1', name: 'Burger', price: 4000, isAvailable: true },
      { id: 'mi-2', name: 'Fries', price: 2000, isAvailable: true },
    ]);
    prisma.branchMenuOverride.findMany.mockResolvedValue([
      { menuItemId: 'mi-1', isAvailable: false, priceOverride: 4500 },
    ]);

    const menu = await service.getBranchMenu('tenant-1', 'br-1');

    expect(menu[0].effectivePrice).toBe(4500);
    expect(menu[0].effectiveAvailable).toBe(false);
    expect(menu[0].hasBranchOverride).toBe(true);
    expect(menu[1].effectivePrice).toBe(2000);
    expect(menu[1].hasBranchOverride).toBe(false);
  });

  it('completes an inter-branch stock transfer and records both movements', async () => {
    prisma.stockTransfer.findUnique.mockResolvedValue({
      id: 'tr-1',
      tenantId: 'tenant-1',
      fromBranchId: 'br-1',
      toBranchId: 'br-2',
      ingredientId: 'ing-1',
      quantity: 10,
      status: 'requested',
    });
    prisma.ingredient.findUnique.mockResolvedValue({
      id: 'ing-1',
      tenantId: 'tenant-1',
      name: 'Rice',
      currentStock: 25,
    });
    prisma.ingredient.findFirst.mockResolvedValue({
      id: 'ing-2',
      tenantId: 'tenant-1',
      branchId: 'br-2',
      name: 'Rice',
      currentStock: 5,
    });
    prisma.stockTransfer.update.mockResolvedValue({ id: 'tr-1', status: 'completed' });

    const res = await service.completeStockTransfer('tr-1', 'tenant-1', 'mgr-1', {});

    expect(res.status).toBe('completed');
    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-1' },
      data: { currentStock: 15 },
    });
    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-2' },
      data: { currentStock: 15 },
    });
    expect(prisma.stockMovement.create).toHaveBeenCalledTimes(2);
  });

  it('aggregates branch comparison report for tenant', async () => {
    prisma.branch.findMany.mockResolvedValue([
      { id: 'br-1', name: 'Lilongwe Main', city: 'Lilongwe', isActive: true },
      { id: 'br-2', name: 'Blantyre Express', city: 'Blantyre', isActive: true },
    ]);
    prisma.order.findMany.mockResolvedValue([
      { branchId: 'br-1', status: 'delivered', totalAmount: 12000 },
      { branchId: 'br-1', status: 'cancelled', totalAmount: 3000 },
      { branchId: 'br-2', status: 'delivered', totalAmount: 8000 },
    ]);
    prisma.ingredient.findMany.mockResolvedValue([
      { branchId: 'br-1', currentStock: 2, reorderThreshold: 5 },
      { branchId: 'br-2', currentStock: 10, reorderThreshold: 5 },
    ]);

    const report = await service.getBranchComparisonReport('tenant-1');

    expect(report.branchesCount).toBe(2);
    expect(report.branches[0].grossRevenue).toBe(12000);
    expect(report.branches[0].lowStockIngredientsCount).toBe(1);
    expect(report.branches[1].grossRevenue).toBe(8000);
    expect(report.branches[1].lowStockIngredientsCount).toBe(0);
  });

  it('enforces tenant isolation on getBranchMenu', async () => {
    prisma.branch.findUnique.mockResolvedValue({ id: 'br-1', tenantId: 'tenant-other' });
    await expect(service.getBranchMenu('tenant-1', 'br-1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
