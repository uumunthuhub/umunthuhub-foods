import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PosService } from './pos.service.js';

function makePrisma() {
  return {
    posShift: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    restaurant: {
      findUnique: vi.fn(),
    },
    order: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
    paymentTransaction: {
      create: vi.fn(),
    },
    paymentLedgerEntry: {
      create: vi.fn(),
    },
  };
}

describe('PosService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let menuItemsService: { findById: ReturnType<typeof vi.fn> };
  let service: PosService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    menuItemsService = {
      findById: vi.fn().mockResolvedValue({
        id: 'item-1',
        name: 'Nsima & Beef',
        price: 4500,
        isAvailable: true,
      }),
    };
    service = new PosService(
      prisma as never,
      menuItemsService as never,
      audit as never,
    );
  });

  it('opens and closes a POS shift with cash variance calculation', async () => {
    prisma.posShift.findFirst.mockResolvedValue(null);
    prisma.posShift.create.mockResolvedValue({
      id: 'shift-1',
      tenantId: 'tenant-1',
      status: 'open',
      openingFloat: 20000,
      expectedCash: 20000,
    });

    const opened = await service.openShift('tenant-1', 'cashier-1', {
      openingFloat: 20000,
    });
    expect(opened.status).toBe('open');

    prisma.posShift.findUnique.mockResolvedValue({
      id: 'shift-1',
      tenantId: 'tenant-1',
      status: 'open',
      expectedCash: 25000,
    });
    prisma.posShift.update.mockResolvedValue({
      id: 'shift-1',
      status: 'closed',
      countedCash: 24500,
      variance: -500,
    });

    const closed = await service.closeShift('shift-1', 'tenant-1', 'cashier-1', {
      countedCash: 24500,
    });
    expect(closed.variance).toBe(-500);
  });

  it('creates a walk-in POS order, records cash payment, updates shift, and returns receipt', async () => {
    prisma.restaurant.findUnique.mockResolvedValue({
      id: 'rest-1',
      tenantId: 'tenant-1',
    });
    prisma.posShift.findFirst.mockResolvedValue({
      id: 'shift-1',
      tenantId: 'tenant-1',
      status: 'open',
    });
    prisma.order.create.mockResolvedValue({
      id: 'order-pos-1',
      tenantId: 'tenant-1',
      orderType: 'walk_in',
      tableNumber: 'T-02',
      subtotal: 9000,
      taxAmount: 0,
      totalAmount: 9000,
      currency: 'MWK',
      items: [{ name: 'Nsima & Beef', quantity: 2, unitPrice: 4500, totalPrice: 9000 }],
    });
    prisma.paymentTransaction.create.mockResolvedValue({
      id: 'tx-pos-1',
      status: 'captured',
      method: 'cash',
    });

    const res = await service.createPosOrder('tenant-1', 'cashier-1', {
      restaurantId: 'rest-1',
      orderType: 'walk_in',
      tableNumber: 'T-02',
      paymentMethod: 'cash',
      items: [{ menuItemId: 'item-1', quantity: 2 }],
    });

    expect(res.order.orderType).toBe('walk_in');
    expect(res.transaction.status).toBe('captured');
    expect(res.receipt.totalAmount).toBe(9000);
    expect(prisma.posShift.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'shift-1' },
        data: expect.objectContaining({
          ordersCount: { increment: 1 },
          expectedCash: { increment: 9000 },
        }),
      }),
    );
  });

  it('enforces tenant isolation on generateReceipt', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      tenantId: 'tenant-other',
    });

    await expect(
      service.generateReceipt('order-1', 'tenant-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
