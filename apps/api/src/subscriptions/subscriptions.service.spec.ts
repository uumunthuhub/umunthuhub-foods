import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubscriptionsService } from './subscriptions.service.js';
import { UserRole } from '../auth/auth.types.js';

function createMockPrisma() {
  return {
    subscriptionPlan: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      upsert: vi.fn(),
    },
    tenantSubscription: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      upsert: vi.fn(),
    },
    usageMeter: {
      upsert: vi.fn(),
      findMany: vi.fn(),
    },
    organization: {
      create: vi.fn(),
    },
    tenant: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    branch: {
      create: vi.fn(),
    },
    restaurant: {
      create: vi.fn(),
    },
    tenantMembership: {
      create: vi.fn(),
    },
    subscriptionInvoice: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('SubscriptionsService', () => {
  let service: SubscriptionsService;
  let prisma: ReturnType<typeof createMockPrisma>;
  const mockAudit = { log: vi.fn() };
  const mockPaychangu = { initiate: vi.fn() };
  const mockPaychanguDirect = { initiate: vi.fn() };

  beforeEach(() => {
    vi.restoreAllMocks();
    prisma = createMockPrisma();
    service = new SubscriptionsService(
      prisma as never,
      mockAudit as never,
      mockPaychangu as never,
      mockPaychanguDirect as never,
    );
  });

  describe('assignTenantPlan', () => {
    it('assigns an active plan to a tenant and writes an audit event', async () => {
      prisma.subscriptionPlan.findUnique.mockResolvedValue({
        id: 'plan-growth',
        code: 'growth',
        isActive: true,
        features: { kds: true, pos: true },
        limits: { monthlyOrders: 5000 },
      });
      prisma.tenantSubscription.upsert.mockResolvedValue({
        id: 'sub-1',
        tenantId: 'tenant-1',
        planId: 'plan-growth',
        status: 'active',
        billingCycle: 'monthly',
        plan: { code: 'growth' },
      });

      const res = await service.assignTenantPlan(
        'tenant-1',
        { planCode: 'growth', billingCycle: 'monthly' },
        'admin-1',
      );

      expect(res.tenantId).toBe('tenant-1');
      expect(res.plan.code).toBe('growth');
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          actorId: 'admin-1',
          action: 'subscription.assigned',
        }),
      );
    });

    it('throws NotFoundException when planCode does not exist or is inactive', async () => {
      prisma.subscriptionPlan.findUnique.mockResolvedValue(null);

      await expect(
        service.assignTenantPlan('tenant-1', { planCode: 'unknown' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('checkEntitlement & assertEntitlement', () => {
    it('allows feature when tenant has an active subscription with feature enabled', async () => {
      prisma.tenantSubscription.findUnique.mockResolvedValue({
        id: 'sub-1',
        tenantId: 'tenant-1',
        status: 'active',
        plan: {
          code: 'growth',
          features: { kds: true, whiteLabel: false },
        },
      });

      const allowed = await service.checkEntitlement('tenant-1', 'kds');
      expect(allowed.allowed).toBe(true);
      expect(allowed.planCode).toBe('growth');

      await expect(service.assertEntitlement('tenant-1', 'kds')).resolves.toBeUndefined();
    });

    it('denies feature when feature is false on the tenant plan', async () => {
      prisma.tenantSubscription.findUnique.mockResolvedValue({
        id: 'sub-1',
        tenantId: 'tenant-1',
        status: 'active',
        plan: {
          code: 'starter',
          features: { kds: false, whiteLabel: false },
        },
      });

      const denied = await service.checkEntitlement('tenant-1', 'whiteLabel');
      expect(denied.allowed).toBe(false);
      expect(denied.reason).toContain('whiteLabel');

      await expect(
        service.assertEntitlement('tenant-1', 'whiteLabel'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('denies feature when subscription is canceled or missing', async () => {
      prisma.tenantSubscription.findUnique.mockResolvedValue({
        id: 'sub-2',
        tenantId: 'tenant-2',
        status: 'canceled',
        plan: {
          code: 'enterprise',
          features: { whiteLabel: true },
        },
      });

      const res = await service.checkEntitlement('tenant-2', 'whiteLabel');
      expect(res.allowed).toBe(false);
      expect(res.subscriptionStatus).toBe('canceled');
    });
  });

  describe('recordUsage', () => {
    it('increments tenant-scoped usage meter and detects when limit is exceeded', async () => {
      prisma.usageMeter.upsert.mockResolvedValue({
        id: 'meter-1',
        tenantId: 'tenant-1',
        metricKey: 'orders',
        periodKey: '2026-12',
        currentCount: 301,
      });
      prisma.tenantSubscription.findUnique.mockResolvedValue({
        id: 'sub-1',
        tenantId: 'tenant-1',
        status: 'active',
        plan: {
          code: 'starter',
          limits: { orders: 300 },
        },
      });

      const res = await service.recordUsage('tenant-1', {
        metricKey: 'orders',
        delta: 1,
        periodKey: '2026-12',
      });

      expect(prisma.usageMeter.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenantId_metricKey_periodKey: {
              tenantId: 'tenant-1',
              metricKey: 'orders',
              periodKey: '2026-12',
            },
          },
        }),
      );
      expect(res.currentCount).toBe(301);
      expect(res.limit).toBe(300);
      expect(res.remaining).toBe(0);
      expect(res.exceeded).toBe(true);
    });
  });

  describe('selfServeOnboard', () => {
    it('provisions org, tenant, branch, restaurant, owner membership, and starter subscription', async () => {
      prisma.subscriptionPlan.findUnique.mockResolvedValue({
        id: 'plan-starter',
        code: 'starter',
        monthlyPriceMwk: 0,
        annualPriceMwk: 0,
        currency: 'MWK',
        isActive: true,
      });
      prisma.tenant.findUnique.mockResolvedValue(null);
      prisma.organization.create.mockResolvedValue({ id: 'org-1', name: 'Mulanje Ltd' });
      prisma.tenant.create.mockResolvedValue({ id: 'tenant-1', slug: 'mulanje-grill' });
      prisma.branch.create.mockResolvedValue({ id: 'branch-1', tenantId: 'tenant-1' });
      prisma.restaurant.create.mockResolvedValue({ id: 'rest-1', tenantId: 'tenant-1' });
      prisma.tenantMembership.create.mockResolvedValue({ id: 'mem-1' });
      prisma.tenantSubscription.create.mockResolvedValue({
        id: 'sub-1',
        tenantId: 'tenant-1',
        status: 'active',
        plan: { code: 'starter' },
      });
      prisma.subscriptionInvoice.create.mockResolvedValue({
        id: 'inv-1',
        status: 'paid',
        amountMwk: 0,
      });

      const res = await service.selfServeOnboard(
        { id: 'user-1', email: 'owner@mulanje.mw', role: UserRole.Vendor },
        {
          organizationName: 'Mulanje Ltd',
          tenantName: 'Mulanje Grill',
          slug: 'mulanje-grill',
          city: 'Blantyre',
        },
      );

      expect(res.tenant.id).toBe('tenant-1');
      expect(res.subscription.status).toBe('active');
      expect(res.invoice.status).toBe('paid');
      expect(prisma.tenantMembership.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-1',
            tenantId: 'tenant-1',
            role: 'owner',
          }),
        }),
      );
    });

    it('rejects duplicate tenant slug during self-serve onboarding', async () => {
      prisma.subscriptionPlan.findUnique.mockResolvedValue({
        id: 'plan-starter',
        code: 'starter',
        isActive: true,
      });
      prisma.tenant.findUnique.mockResolvedValue({ id: 'existing-tenant' });

      await expect(
        service.selfServeOnboard(
          { id: 'user-1', email: 'owner@mulanje.mw', role: UserRole.Vendor },
          {
            organizationName: 'Mulanje Ltd',
            tenantName: 'Mulanje Grill',
            slug: 'mulanje-grill',
          },
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('createBillingCheckout & markInvoicePaid', () => {
    it('creates an invoice and initiates Paychangu checkout for paid plan', async () => {
      prisma.subscriptionPlan.findUnique.mockResolvedValue({
        id: 'plan-growth',
        code: 'growth',
        monthlyPriceMwk: 75000,
        annualPriceMwk: 750000,
        currency: 'MWK',
        isActive: true,
      });
      prisma.tenantSubscription.findUnique.mockResolvedValue({
        id: 'sub-1',
        tenantId: 'tenant-1',
        plan: { code: 'starter' },
      });
      prisma.subscriptionInvoice.create.mockResolvedValue({
        id: 'inv-growth-1',
        tenantId: 'tenant-1',
        subscriptionId: 'sub-1',
        amountMwk: 75000,
        status: 'pending',
      });
      mockPaychangu.initiate.mockResolvedValue({
        status: 'pending',
        externalRef: 'sub_inv_inv-growth-1',
        metadata: { paymentUrl: 'https://checkout.paychangu.com/sub-1' },
      });
      prisma.subscriptionInvoice.update.mockResolvedValue({
        id: 'inv-growth-1',
        status: 'pending',
        paymentUrl: 'https://checkout.paychangu.com/sub-1',
      });

      const res = await service.createBillingCheckout('tenant-1', 'owner@mulanje.mw', {
        planCode: 'growth',
        billingCycle: 'monthly',
        paymentMethod: 'paychangu',
      });

      expect(res.paymentUrl).toBe('https://checkout.paychangu.com/sub-1');
    });

    it('marks invoice paid and activates the tenant subscription', async () => {
      const now = new Date();
      prisma.subscriptionInvoice.findUnique.mockResolvedValue({
        id: 'inv-growth-1',
        tenantId: 'tenant-1',
        subscriptionId: 'sub-1',
        planCode: 'growth',
        billingCycle: 'monthly',
        amountMwk: 75000,
        periodStart: now,
        periodEnd: now,
      });
      prisma.subscriptionPlan.findUnique.mockResolvedValue({
        id: 'plan-growth',
        code: 'growth',
      });
      prisma.subscriptionInvoice.update.mockResolvedValue({
        id: 'inv-growth-1',
        status: 'paid',
      });
      prisma.tenantSubscription.update.mockResolvedValue({
        id: 'sub-1',
        status: 'active',
      });

      const paid = await service.markInvoicePaid('inv-growth-1', 'pcg-ref-1', 'admin-1');
      expect(paid.status).toBe('paid');
      expect(prisma.tenantSubscription.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'sub-1' },
          data: expect.objectContaining({ status: 'active', planId: 'plan-growth' }),
        }),
      );
    });

    it('scopes invoice queries by tenantId', async () => {
      prisma.subscriptionInvoice.findMany.mockResolvedValue([]);
      await service.listTenantInvoices('tenant-1');
      expect(prisma.subscriptionInvoice.findMany).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-1' },
        orderBy: { createdAt: 'desc' },
      });
    });
  });
});
