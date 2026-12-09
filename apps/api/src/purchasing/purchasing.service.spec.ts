import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PurchasingService } from './purchasing.service.js';

function makePrisma() {
  return {
    supplier: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    ingredient: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    purchaseOrder: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    purchaseOrderItem: {
      update: vi.fn(),
      findMany: vi.fn(),
    },
    stockMovement: {
      create: vi.fn(),
    },
    ingredientBatch: {
      create: vi.fn(),
    },
  };
}

describe('PurchasingService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: PurchasingService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new PurchasingService(prisma as never, audit as never);
  });

  it('creates a purchase order with computed totalCost', async () => {
    prisma.supplier.findUnique.mockResolvedValue({
      id: 'sup-1',
      tenantId: 'tenant-1',
    });
    prisma.ingredient.findUnique.mockResolvedValue({
      id: 'ing-1',
      tenantId: 'tenant-1',
    });
    prisma.purchaseOrder.create.mockResolvedValue({
      id: 'po-1',
      tenantId: 'tenant-1',
      status: 'ordered',
      totalCost: 30000,
    });

    const po = await service.createPurchaseOrder('tenant-1', 'staff-1', {
      supplierId: 'sup-1',
      items: [{ ingredientId: 'ing-1', quantityOrdered: 20, unitCost: 1500 }],
    });

    expect(po.totalCost).toBe(30000);
    expect(po.status).toBe('ordered');
  });

  it('receives goods against a PO, updates stock, creates batch, and marks PO received', async () => {
    prisma.purchaseOrder.findUnique.mockResolvedValue({
      id: 'po-1',
      tenantId: 'tenant-1',
      status: 'ordered',
      items: [
        {
          id: 'poi-1',
          ingredientId: 'ing-1',
          quantityOrdered: 20,
          quantityReceived: 0,
          unitCost: 1500,
        },
      ],
    });
    prisma.ingredient.findUnique.mockResolvedValue({
      id: 'ing-1',
      tenantId: 'tenant-1',
      currentStock: 5,
    });
    prisma.purchaseOrderItem.findMany.mockResolvedValue([
      { id: 'poi-1', quantityOrdered: 20, quantityReceived: 20 },
    ]);
    prisma.purchaseOrder.update.mockResolvedValue({
      id: 'po-1',
      status: 'received',
    });

    const res = await service.receiveGoods('po-1', 'tenant-1', 'staff-1', {
      items: [{ itemId: 'poi-1', quantityReceived: 20, batchCode: 'B-01' }],
    });

    expect(res.status).toBe('received');
    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-1' },
      data: { currentStock: 25, unitCost: 1500 },
    });
    expect(prisma.stockMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'restock', quantityDelta: 20 }),
      }),
    );
    expect(prisma.ingredientBatch.create).toHaveBeenCalled();
  });

  it('computes tenant-scoped inventory valuation report', async () => {
    prisma.ingredient.findMany.mockResolvedValue([
      {
        id: 'ing-1',
        name: 'Tomatoes',
        sku: 'TOM-1',
        unit: 'kg',
        currentStock: 10,
        reorderThreshold: 5,
        unitCost: 1500,
        currency: 'MWK',
      },
      {
        id: 'ing-2',
        name: 'Beef',
        sku: 'BEF-1',
        unit: 'kg',
        currentStock: 2,
        reorderThreshold: 5,
        unitCost: 8000,
        currency: 'MWK',
      },
    ]);

    const report = await service.getInventoryValuationReport('tenant-1');

    expect(report.totalIngredients).toBe(2);
    expect(report.lowStockCount).toBe(1);
    expect(report.totalValuation).toBe(31000);
  });

  it('enforces tenant isolation on updateSupplier', async () => {
    prisma.supplier.findUnique.mockResolvedValue({
      id: 'sup-1',
      tenantId: 'tenant-other',
    });

    await expect(
      service.updateSupplier('sup-1', 'tenant-1', { name: 'Hack' }),
    ).rejects.toThrow(NotFoundException);
  });
});
