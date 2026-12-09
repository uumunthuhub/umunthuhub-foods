import { createHmac } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportingService } from './reporting.service.js';

function makePrisma() {
  return {
    order: { findMany: vi.fn() },
    deliveryJob: { findMany: vi.fn() },
    paymentTransaction: { findMany: vi.fn() },
    refund: { findMany: vi.fn() },
    webhookSubscription: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    webhookDeliveryLog: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
  };
}

describe('ReportingService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: ReportingService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new ReportingService(prisma as never, audit as never);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('aggregates tenant-scoped operational report', async () => {
    prisma.order.findMany.mockResolvedValue([
      { status: 'delivered', totalAmount: 6000, currency: 'MWK' },
      { status: 'delivered', totalAmount: 4000, currency: 'MWK' },
      { status: 'cancelled', totalAmount: 2500, currency: 'MWK' },
      { status: 'cooking', totalAmount: 3000, currency: 'MWK' },
    ]);
    prisma.deliveryJob.findMany.mockResolvedValue([
      { status: 'completed', payoutAmount: 1000 },
      { status: 'completed', payoutAmount: 1200 },
      { status: 'declined', payoutAmount: 1000 },
    ]);
    prisma.paymentTransaction.findMany.mockResolvedValue([
      { method: 'paychangu', status: 'captured', amount: 10000, currency: 'MWK' },
      { method: 'cod', status: 'pending', amount: 3000, currency: 'MWK' },
    ]);
    prisma.refund.findMany.mockResolvedValue([
      { status: 'succeeded', amount: 1500 },
    ]);

    const report = await service.getOperationalReport('tenant-1');

    expect(report.orders.totalOrders).toBe(4);
    expect(report.orders.completedOrders).toBe(2);
    expect(report.orders.grossOrderValue).toBe(10000);
    expect(report.orders.averageOrderValue).toBe(5000);
    expect(report.deliveries.completedJobs).toBe(2);
    expect(report.deliveries.totalPayouts).toBe(2200);
    expect(report.payments.capturedAmount).toBe(10000);
    expect(report.payments.codPendingAmount).toBe(3000);
    expect(report.payments.refundedAmount).toBe(1500);
    expect(report.payments.netRevenue).toBe(8500);
  });

  it('signs and dispatches outbound webhooks to matching subscriptions', async () => {
    const secret = 'whsec_test_secret';
    prisma.webhookSubscription.findMany.mockResolvedValue([
      {
        id: 'sub-1',
        tenantId: 'tenant-1',
        url: 'https://partner.example.com/hook',
        secret,
        events: ['order.created'],
        isActive: true,
      },
      {
        id: 'sub-2',
        tenantId: 'tenant-1',
        url: 'https://partner.example.com/other',
        secret: 'other',
        events: ['payment.refunded'],
        isActive: true,
      },
    ]);

    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    prisma.webhookDeliveryLog.create.mockImplementation(async ({ data }) => ({
      id: 'log-1',
      ...data,
    }));

    const logs = await service.dispatchEvent('tenant-1', 'order.created', {
      orderId: 'order-1',
    });

    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe('delivered');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [, init] = fetchMock.mock.calls[0];
    const expectedSig = createHmac('sha256', secret)
      .update(init.body)
      .digest('hex');
    expect(init.headers['X-Umunthuhub-Signature']).toBe(expectedSig);
    expect(init.headers['X-Umunthuhub-Event']).toBe('order.created');
  });

  it('enforces tenant isolation on deleteSubscription', async () => {
    prisma.webhookSubscription.findUnique.mockResolvedValue({
      id: 'sub-1',
      tenantId: 'tenant-other',
    });

    await expect(
      service.deleteSubscription('sub-1', 'tenant-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
