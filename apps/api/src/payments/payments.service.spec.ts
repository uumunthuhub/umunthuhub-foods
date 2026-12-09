import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentsService } from './payments.service.js';
import { CodPaymentProvider } from './providers/cod-payment.provider.js';
import { PaychanguPaymentProvider } from './providers/paychangu-payment.provider.js';
import { PaychanguDirectProvider } from './providers/paychangu-direct.provider.js';

function createMockPrisma() {
  return {
    order: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    paymentTransaction: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    paymentLedgerEntry: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    refund: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: ReturnType<typeof createMockPrisma>;
  let codProvider: CodPaymentProvider;
  let paychanguProvider: PaychanguPaymentProvider;
  let directProvider: PaychanguDirectProvider;
  const mockAudit = { log: vi.fn() };
  const secretKey = 'test_paychangu_secret';

  beforeEach(() => {
    vi.restoreAllMocks();
    prisma = createMockPrisma();
    codProvider = new CodPaymentProvider();
    const configService = {
      get: vi.fn((key: string) =>
        key === 'PAYCHANGU_SECRET_KEY' ? secretKey : undefined,
      ),
    } as unknown as ConfigService;
    paychanguProvider = new PaychanguPaymentProvider(configService);
    directProvider = new PaychanguDirectProvider(configService);
    service = new PaymentsService(
      prisma as any,
      codProvider,
      paychanguProvider,
      directProvider,
      mockAudit as any,
    );
  });

  describe('initiateCod', () => {
    it('creates a pending COD transaction and ledger entry', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        tenantId: 'tenant-1',
        status: 'incoming',
        totalAmount: 5500,
        currency: 'MWK',
      });
      prisma.paymentTransaction.create.mockResolvedValue({
        id: 'tx-1',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        provider: 'cash_on_delivery',
        method: 'cod',
        status: 'pending',
        amount: 5500,
        currency: 'MWK',
        idempotencyKey: 'idem-1',
        externalRef: 'cod_order-1',
        collectedByRiderId: null,
        collectedAt: null,
        metadata: { requiresCollectionOnDelivery: true },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.initiateCod('cust-1', 'tenant-1', {
        orderId: 'order-1',
        idempotencyKey: 'idem-1',
      });

      expect(result.status).toBe('pending');
      expect(result.method).toBe('cod');
      expect(prisma.paymentLedgerEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            entryType: 'charge_initiated',
            amount: 5500,
          }),
        }),
      );
    });

    it('returns existing transaction on idempotencyKey hit', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        id: 'tx-existing',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        provider: 'cash_on_delivery',
        method: 'cod',
        status: 'pending',
        amount: 5500,
        currency: 'MWK',
        idempotencyKey: 'idem-1',
        externalRef: 'cod_order-1',
        collectedByRiderId: null,
        collectedAt: null,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.initiateCod('cust-1', 'tenant-1', {
        orderId: 'order-1',
        idempotencyKey: 'idem-1',
      });

      expect(result.id).toBe('tx-existing');
      expect(prisma.paymentTransaction.create).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when order belongs to another tenant', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        tenantId: 'tenant-other',
        status: 'incoming',
        totalAmount: 5500,
        currency: 'MWK',
      });

      await expect(
        service.initiateCod('cust-1', 'tenant-1', { orderId: 'order-1' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when order belongs to another customer', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        tenantId: 'tenant-1',
        customerId: 'cust-other',
        status: 'incoming',
        totalAmount: 5500,
        currency: 'MWK',
      });

      await expect(
        service.initiateCod('cust-1', 'tenant-1', { orderId: 'order-1' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('markCodCollected', () => {
    it('captures COD payment, marks order delivered, and adds cod_collected ledger entry', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        id: 'tx-1',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        provider: 'cash_on_delivery',
        method: 'cod',
        status: 'pending',
        amount: 5500,
        currency: 'MWK',
        idempotencyKey: null,
        externalRef: 'cod_order-1',
        collectedByRiderId: null,
        collectedAt: null,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      prisma.paymentTransaction.update.mockResolvedValue({
        id: 'tx-1',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        provider: 'cash_on_delivery',
        method: 'cod',
        status: 'captured',
        amount: 5500,
        currency: 'MWK',
        idempotencyKey: null,
        externalRef: 'cod_order-1',
        collectedByRiderId: 'rider-1',
        collectedAt: new Date(),
        metadata: { amountCollected: 5500 },
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        tenantId: 'tenant-1',
        status: 'picked_up',
      });

      const result = await service.markCodCollected(
        'tx-1',
        'rider-1',
        'tenant-1',
        { amountCollected: 5500 },
      );

      expect(result.status).toBe('captured');
      expect(result.collectedByRiderId).toBe('rider-1');
      expect(prisma.order.update).toHaveBeenCalledWith({
        where: { id: 'order-1' },
        data: { status: 'delivered' },
      });
      expect(prisma.paymentLedgerEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            entryType: 'cod_collected',
            actorId: 'rider-1',
          }),
        }),
      );
    });

    it('throws ForbiddenException on cross-tenant collection attempt', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        id: 'tx-1',
        tenantId: 'tenant-other',
        status: 'pending',
      });

      await expect(
        service.markCodCollected('tx-1', 'rider-1', 'tenant-1', {}),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException if transaction is not pending', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        id: 'tx-1',
        tenantId: 'tenant-1',
        status: 'captured',
      });

      await expect(
        service.markCodCollected('tx-1', 'rider-1', 'tenant-1', {}),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('initiatePaychangu', () => {
    it('creates transaction and returns Paychangu checkout paymentUrl', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        tenantId: 'tenant-1',
        status: 'incoming',
        totalAmount: 12000,
        currency: 'MWK',
      });
      prisma.paymentTransaction.create.mockResolvedValue({
        id: 'tx-pcg-1',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        provider: 'paychangu',
        method: 'paychangu',
        status: 'pending',
        amount: 12000,
        currency: 'MWK',
        idempotencyKey: 'idem-pcg-1',
        externalRef: null,
        collectedByRiderId: null,
        collectedAt: null,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      vi.spyOn(paychanguProvider, 'initiate').mockResolvedValue({
        status: 'pending',
        externalRef: 'idem-pcg-1',
        metadata: {
          paymentUrl: 'https://checkout.paychangu.com/pay/abc123',
          txRef: 'idem-pcg-1',
        },
      });

      prisma.paymentTransaction.update.mockResolvedValue({
        id: 'tx-pcg-1',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        provider: 'paychangu',
        method: 'paychangu',
        status: 'pending',
        amount: 12000,
        currency: 'MWK',
        idempotencyKey: 'idem-pcg-1',
        externalRef: 'idem-pcg-1',
        collectedByRiderId: null,
        collectedAt: null,
        metadata: {
          paymentUrl: 'https://checkout.paychangu.com/pay/abc123',
          txRef: 'idem-pcg-1',
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.initiatePaychangu(
        'cust-1',
        'tenant-1',
        'cust@example.com',
        {
          orderId: 'order-1',
          returnUrl: 'https://app.example.com/return',
          callbackUrl: 'https://app.example.com/callback',
          idempotencyKey: 'idem-pcg-1',
        },
      );

      expect(res.paymentUrl).toBe('https://checkout.paychangu.com/pay/abc123');
      expect(res.transactionId).toBe('tx-pcg-1');
      expect(res.txRef).toBe('idem-pcg-1');
    });
  });

  describe('handlePaychanguWebhook', () => {
    it('verifies signature, re-queries Paychangu, and captures payment', async () => {
      const data = {
        tx_ref: 'pcg_tx-1',
        status: 'success',
        amount: 12000,
        currency: 'MWK',
      };
      const signature = createHmac('sha256', secretKey)
        .update(JSON.stringify(data))
        .digest('hex');

      prisma.paymentTransaction.findFirst.mockResolvedValue({
        id: 'tx-1',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        provider: 'paychangu',
        method: 'paychangu',
        status: 'pending',
        amount: 12000,
        currency: 'MWK',
        externalRef: 'pcg_tx-1',
        metadata: {},
      });

      vi.spyOn(paychanguProvider, 'verify').mockResolvedValue({
        status: 'captured',
        externalRef: 'pcg_tx-1',
      });

      const res = await service.handlePaychanguWebhook(
        { event: 'charge.completed', data },
        signature,
      );

      expect(res).toEqual({ received: true, status: 'captured' });
      expect(prisma.paymentTransaction.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tx-1' },
          data: expect.objectContaining({ status: 'captured' }),
        }),
      );
      expect(prisma.paymentLedgerEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ entryType: 'captured' }),
        }),
      );
    });

    it('rejects invalid HMAC signature with UnauthorizedException', async () => {
      await expect(
        service.handlePaychanguWebhook(
          {
            event: 'charge.completed',
            data: {
              tx_ref: 'pcg_tx-1',
              status: 'success',
              amount: 12000,
              currency: 'MWK',
            },
          },
          'bad-signature',
        ),
      ).rejects.toThrow(UnauthorizedException);
    });
  });


  describe('refund workflows', () => {
    it('creates a tenant-scoped partial refund request and audit entry', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({ id: 'tx-1', tenantId: 'tenant-1', status: 'captured', amount: 5000, currency: 'MWK' });
      prisma.refund.findMany.mockResolvedValue([]);
      prisma.refund.create.mockResolvedValue({ id: 'refund-1', tenantId: 'tenant-1', transactionId: 'tx-1', amount: 1500, currency: 'MWK', reason: 'Missing item', status: 'pending_approval' });

      const result = await service.requestRefund('tx-1', 'customer-1', 'tenant-1', { amount: 1500, reason: 'Missing item' });

      expect(result.status).toBe('pending_approval');
      expect(prisma.refund.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ tenantId: 'tenant-1', amount: 1500 }) }));
      expect(mockAudit.log).toHaveBeenCalledWith(expect.objectContaining({ action: 'payment.refund.requested' }));
    });

    it('rejects requests above the unrefunded balance', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({ id: 'tx-1', tenantId: 'tenant-1', status: 'captured', amount: 5000, currency: 'MWK' });
      prisma.refund.findMany.mockResolvedValue([{ amount: 4000 }]);
      await expect(service.requestRefund('tx-1', 'customer-1', 'tenant-1', { amount: 1500, reason: 'Over balance' })).rejects.toThrow(BadRequestException);
    });

    it('rejects cross-tenant refund requests without exposing the transaction', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({ id: 'tx-1', tenantId: 'other-tenant', status: 'captured', amount: 5000, currency: 'MWK' });
      await expect(service.requestRefund('tx-1', 'customer-1', 'tenant-1', { amount: 100, reason: 'Wrong tenant' })).rejects.toThrow(NotFoundException);
    });

    it('approves a COD partial refund and updates transaction status to partially_refunded', async () => {
      prisma.refund.findUnique.mockResolvedValue({
        id: 'refund-1',
        tenantId: 'tenant-1',
        transactionId: 'tx-1',
        amount: 1500,
        currency: 'MWK',
        reason: 'Missing item',
        status: 'pending_approval',
      });
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        id: 'tx-1',
        tenantId: 'tenant-1',
        provider: 'cash_on_delivery',
        status: 'captured',
        amount: 5000,
        currency: 'MWK',
        externalRef: 'cod_order-1',
      });
      prisma.refund.update.mockResolvedValue({
        id: 'refund-1',
        status: 'succeeded',
        amount: 1500,
      });
      prisma.refund.findMany.mockResolvedValue([]);

      const result = await service.decideRefund('refund-1', 'owner-1', 'tenant-1', {
        decision: 'approve',
        note: 'Verified missing side',
      });

      expect(result.status).toBe('succeeded');
      expect(prisma.paymentTransaction.update).toHaveBeenCalledWith({
        where: { id: 'tx-1' },
        data: { status: 'partially_refunded' },
      });
      expect(prisma.paymentLedgerEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ entryType: 'refund', amount: 1500 }),
        }),
      );
    });

    it('reconciles a manual Paychangu refund to succeeded and marks transaction refunded', async () => {
      prisma.refund.findUnique.mockResolvedValue({
        id: 'refund-2',
        tenantId: 'tenant-1',
        transactionId: 'tx-2',
        amount: 12000,
        currency: 'MWK',
        status: 'processing',
      });
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        id: 'tx-2',
        tenantId: 'tenant-1',
        amount: 12000,
        currency: 'MWK',
      });
      prisma.refund.update.mockResolvedValue({ id: 'refund-2', status: 'succeeded' });
      prisma.refund.findMany.mockResolvedValue([{ amount: 12000 }]);

      const res = await service.reconcileRefund('refund-2', 'owner-1', 'tenant-1', {
        outcome: 'succeeded',
        providerRef: 'pcg-dash-999',
      });

      expect(res.status).toBe('succeeded');
      expect(prisma.paymentTransaction.update).toHaveBeenCalledWith({
        where: { id: 'tx-2' },
        data: { status: 'refunded' },
      });
    });

    it('computes tenant-scoped reconciliation summary', async () => {
      prisma.paymentTransaction.findMany.mockResolvedValue([
        { method: 'cod', status: 'captured', amount: 5000, currency: 'MWK' },
        { method: 'cod', status: 'pending', amount: 2000, currency: 'MWK' },
        { method: 'paychangu', status: 'partially_refunded', amount: 10000, currency: 'MWK' },
      ]);
      prisma.refund.findMany.mockResolvedValue([
        { status: 'succeeded', amount: 2500 },
        { status: 'pending_approval', amount: 1000 },
      ]);
      prisma.paymentLedgerEntry.findMany.mockResolvedValue([]);

      const summary = await service.getReconciliationSummary('tenant-1');

      expect(summary.grossCaptured).toBe(15000);
      expect(summary.totalRefunded).toBe(2500);
      expect(summary.netSettled).toBe(12500);
      expect(summary.codPending).toBe(2000);
      expect(summary.codCollected).toBe(5000);
      expect(summary.paychanguCaptured).toBe(10000);
      expect(summary.pendingRefundsCount).toBe(1);
    });
  });

  describe('PaychanguPaymentProvider (Standard API)', () => {
    it('parses data.checkout_url and data.data.tx_ref from Standard Checkout response', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            status: 'success',
            message: 'Hosted payment session generated successfully.',
            data: {
              event: 'checkout.session:created',
              checkout_url: 'https://checkout.paychangu.com/923677185321',
              data: {
                tx_ref: 'pcg_tx-999',
                currency: 'MWK',
                amount: 1000,
                status: 'pending',
              },
            },
          }),
        }),
      );

      const res = await paychanguProvider.initiate({
        transactionId: 'tx-999',
        orderId: 'order-1',
        tenantId: 'tenant-1',
        amount: 1000,
        currency: 'MWK',
        metadata: {
          returnUrl: 'http://localhost:3000/return',
          callbackUrl: 'http://localhost:3000/callback',
        },
      });

      expect(res.status).toBe('pending');
      expect(res.externalRef).toBe('pcg_tx-999');
      expect(res.metadata?.['paymentUrl']).toBe(
        'https://checkout.paychangu.com/923677185321',
      );
      vi.unstubAllGlobals();
    });
  });

  describe('initiateMobileMoney', () => {
    it('creates transaction and calls direct mobile money provider for airtel_money', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-mm-1',
        tenantId: 'tenant-1',
        customerId: 'cust-1',
        status: 'incoming',
        totalAmount: 15000,
        currency: 'MWK',
      });
      prisma.paymentTransaction.create.mockResolvedValue({
        id: 'tx-mm-1',
        tenantId: 'tenant-1',
        orderId: 'order-mm-1',
        provider: 'paychangu_mobile_money',
        method: 'mobile_money',
        status: 'pending',
        amount: 15000,
        currency: 'MWK',
        idempotencyKey: 'idem-mm-1',
        externalRef: null,
        collectedByRiderId: null,
        collectedAt: null,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const initSpy = vi.spyOn(directProvider, 'initiate').mockResolvedValue({
        status: 'pending',
        externalRef: 'chg-airtel-123',
        metadata: {
          operator: 'airtel_money',
          phone: '+265991234567',
          chargeId: 'chg-airtel-123',
        },
      });

      prisma.paymentTransaction.update.mockResolvedValue({
        id: 'tx-mm-1',
        tenantId: 'tenant-1',
        orderId: 'order-mm-1',
        provider: 'paychangu_mobile_money',
        method: 'mobile_money',
        status: 'pending',
        amount: 15000,
        currency: 'MWK',
        idempotencyKey: 'idem-mm-1',
        externalRef: 'chg-airtel-123',
        collectedByRiderId: null,
        collectedAt: null,
        metadata: {
          operator: 'airtel_money',
          phone: '+265991234567',
          chargeId: 'chg-airtel-123',
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.initiateMobileMoney(
        'cust-1',
        'tenant-1',
        'cust@example.com',
        {
          orderId: 'order-mm-1',
          operator: 'airtel_money',
          phone: '+265991234567',
          idempotencyKey: 'idem-mm-1',
        },
      );

      expect(initSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: 'order-mm-1',
          tenantId: 'tenant-1',
          metadata: expect.objectContaining({
            operator: 'airtel_money',
            phone: '+265991234567',
          }),
        }),
      );
      expect(res.externalRef).toBe('chg-airtel-123');
      expect(res.provider).toBe('paychangu_mobile_money');
    });

    it('rejects cross-tenant mobile money initiation', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-mm-1',
        tenantId: 'other-tenant',
        customerId: 'cust-1',
        status: 'incoming',
        totalAmount: 15000,
        currency: 'MWK',
      });

      await expect(
        service.initiateMobileMoney('cust-1', 'tenant-1', 'cust@example.com', {
          orderId: 'order-mm-1',
          operator: 'tnm_mpamba',
          phone: '+265881234567',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByOrder', () => {
    it('scopes payment queries by tenantId', async () => {
      prisma.paymentTransaction.findMany.mockResolvedValue([]);
      await service.findByOrder('order-1', 'tenant-1');
      expect(prisma.paymentTransaction.findMany).toHaveBeenCalledWith({
        where: { orderId: 'order-1', tenantId: 'tenant-1' },
        orderBy: { createdAt: 'desc' },
      });
    });
  });
});

