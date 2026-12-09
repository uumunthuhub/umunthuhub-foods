import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinancialsService } from './financials.service.js';

function makePrisma() {
  return {
    tenant: { findUnique: vi.fn() },
    order: { findMany: vi.fn() },
    deliveryJob: { findMany: vi.fn() },
    refund: { findMany: vi.fn() },
    purchaseOrder: { findMany: vi.fn() },
    settlement: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('FinancialsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: FinancialsService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new FinancialsService(prisma as never, audit as never);
    prisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-1',
      currency: 'MWK',
      taxRate: 0.165,
    });
  });

  it('computes P&L with estimated COGS clearly labeled when no POs exist', async () => {
    prisma.order.findMany.mockResolvedValue([
      { totalAmount: 10000, taxAmount: 0 },
      { totalAmount: 10000, taxAmount: 0 },
    ]);
    prisma.deliveryJob.findMany.mockResolvedValue([{ payoutAmount: 2000 }]);
    prisma.refund.findMany.mockResolvedValue([{ amount: 1000 }]);
    prisma.purchaseOrder.findMany.mockResolvedValue([]);

    const pnl = await service.getFinancialPnlReport('tenant-1', {
      commissionRate: 0.1,
    });

    expect(pnl.grossSales).toBe(20000);
    expect(pnl.refundsTotal).toBe(1000);
    expect(pnl.netSales).toBe(19000);
    expect(pnl.platformCommission).toBe(1900);
    expect(pnl.riderPayouts).toBe(2000);
    expect(pnl.netRestaurantSettlement).toBe(15100);
    expect(pnl.cogsIsEstimated).toBe(true);
    expect(pnl.cogs).toBe(6650);
    expect(pnl.costDataNote).toContain('Estimated COGS');
  });

  it('uses actual COGS when received purchase orders exist and exports CSV', async () => {
    prisma.order.findMany.mockResolvedValue([{ totalAmount: 20000, taxAmount: 2500 }]);
    prisma.deliveryJob.findMany.mockResolvedValue([]);
    prisma.refund.findMany.mockResolvedValue([]);
    prisma.purchaseOrder.findMany.mockResolvedValue([{ totalCost: 8000 }]);

    const exportRes = await service.exportFinancialReportCsv('tenant-1');
    expect(exportRes.contentType).toBe('text/csv');
    expect(exportRes.csv).toContain('cogsIsEstimated,false');
    expect(exportRes.csv).toContain('cogs,8000');
  });

  it('enforces tenant isolation on markSettlementPaid', async () => {
    prisma.settlement.findUnique.mockResolvedValue({
      id: 'set-1',
      tenantId: 'tenant-other',
      status: 'pending',
    });

    await expect(
      service.markSettlementPaid('set-1', 'tenant-1', 'admin-1', {
        reference: 'REF-1',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
