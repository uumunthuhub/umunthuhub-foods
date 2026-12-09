import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { PaychanguPaymentProvider } from '../payments/providers/paychangu-payment.provider.js';
import { PaychanguDirectProvider } from '../payments/providers/paychangu-direct.provider.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type {
  AssignTenantPlanDto,
  CreatePlanDto,
  CreateSubscriptionCheckoutDto,
  RecordUsageDto,
  SelfServeOnboardDto,
  UpdatePlanDto,
} from './subscriptions.dto.js';

export interface EntitlementCheckResult {
  allowed: boolean;
  featureKey: string;
  planCode: string | null;
  subscriptionStatus: string | null;
  reason?: string;
}

export interface UsageMeterResult {
  metricKey: string;
  periodKey: string;
  currentCount: number;
  limit: number | null;
  remaining: number | null;
  exceeded: boolean;
}

export const DEFAULT_PLANS: CreatePlanDto[] = [
  {
    code: 'starter',
    name: 'Starter Kitchen',
    description: 'Single-branch digital storefront, POS, and mobile-money checkout.',
    monthlyPriceMwk: 0,
    annualPriceMwk: 0,
    currency: 'MWK',
    features: {
      pos: true,
      kds: false,
      multiBranch: false,
      whiteLabel: false,
      apiWebhooks: false,
      inventory: true,
      loyalty: false,
    },
    limits: {
      maxBranches: 1,
      maxStaff: 5,
      maxMenuItems: 50,
      monthlyOrders: 300,
    },
    isActive: true,
    sortOrder: 1,
  },
  {
    code: 'growth',
    name: 'Growth Multi-Branch',
    description: 'Full KDS, multi-branch menu overrides, loyalty, and marketing automation.',
    monthlyPriceMwk: 75000,
    annualPriceMwk: 750000,
    currency: 'MWK',
    features: {
      pos: true,
      kds: true,
      multiBranch: true,
      whiteLabel: false,
      apiWebhooks: true,
      inventory: true,
      loyalty: true,
    },
    limits: {
      maxBranches: 5,
      maxStaff: 30,
      maxMenuItems: 300,
      monthlyOrders: 5000,
    },
    isActive: true,
    sortOrder: 2,
  },
  {
    code: 'enterprise',
    name: 'Enterprise White-Label',
    description: 'Unlimited branches, custom domain white-labeling, and SLA support.',
    monthlyPriceMwk: 250000,
    annualPriceMwk: 2500000,
    currency: 'MWK',
    features: {
      pos: true,
      kds: true,
      multiBranch: true,
      whiteLabel: true,
      apiWebhooks: true,
      inventory: true,
      loyalty: true,
    },
    limits: {
      maxBranches: 100,
      maxStaff: 500,
      maxMenuItems: 5000,
      monthlyOrders: 100000,
    },
    isActive: true,
    sortOrder: 3,
  },
];

@Injectable()
export class SubscriptionsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly audit?: AuditService,
    @Optional()
    @Inject(PaychanguPaymentProvider)
    private readonly paychanguProvider?: PaychanguPaymentProvider,
    @Optional()
    @Inject(PaychanguDirectProvider)
    private readonly paychanguDirectProvider?: PaychanguDirectProvider,
  ) {}

  async listPlans(includeInactive = false) {
    return this.prisma.subscriptionPlan.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async seedDefaultPlans() {
    const results = [];
    for (const plan of DEFAULT_PLANS) {
      const upserted = await this.prisma.subscriptionPlan.upsert({
        where: { code: plan.code },
        update: {
          name: plan.name,
          description: plan.description ?? null,
          monthlyPriceMwk: plan.monthlyPriceMwk,
          annualPriceMwk: plan.annualPriceMwk,
          currency: plan.currency ?? 'MWK',
          features: (plan.features ?? {}) as Prisma.InputJsonValue,
          limits: (plan.limits ?? {}) as Prisma.InputJsonValue,
          isActive: plan.isActive ?? true,
          sortOrder: plan.sortOrder ?? 0,
        },
        create: {
          code: plan.code,
          name: plan.name,
          description: plan.description ?? null,
          monthlyPriceMwk: plan.monthlyPriceMwk,
          annualPriceMwk: plan.annualPriceMwk,
          currency: plan.currency ?? 'MWK',
          features: (plan.features ?? {}) as Prisma.InputJsonValue,
          limits: (plan.limits ?? {}) as Prisma.InputJsonValue,
          isActive: plan.isActive ?? true,
          sortOrder: plan.sortOrder ?? 0,
        },
      });
      results.push(upserted);
    }
    return results;
  }

  async createPlan(dto: CreatePlanDto) {
    return this.prisma.subscriptionPlan.create({
      data: {
        code: dto.code,
        name: dto.name,
        description: dto.description ?? null,
        monthlyPriceMwk: dto.monthlyPriceMwk,
        annualPriceMwk: dto.annualPriceMwk,
        currency: dto.currency ?? 'MWK',
        features: (dto.features ?? {}) as Prisma.InputJsonValue,
        limits: (dto.limits ?? {}) as Prisma.InputJsonValue,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async updatePlan(id: string, dto: UpdatePlanDto) {
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Subscription plan not found');
    }
    return this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.monthlyPriceMwk !== undefined && { monthlyPriceMwk: dto.monthlyPriceMwk }),
        ...(dto.annualPriceMwk !== undefined && { annualPriceMwk: dto.annualPriceMwk }),
        ...(dto.features !== undefined && {
          features: dto.features as Prisma.InputJsonValue,
        }),
        ...(dto.limits !== undefined && {
          limits: dto.limits as Prisma.InputJsonValue,
        }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      },
    });
  }

  async getTenantSubscription(tenantId: string) {
    return this.prisma.tenantSubscription.findUnique({
      where: { tenantId },
      include: { plan: true },
    });
  }

  async assignTenantPlan(
    tenantId: string,
    dto: AssignTenantPlanDto,
    actorId?: string,
  ) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: dto.planCode },
    });
    if (!plan || !plan.isActive) {
      throw new NotFoundException(`Active subscription plan "${dto.planCode}" not found`);
    }

    const billingCycle = dto.billingCycle ?? 'monthly';
    const status = dto.status ?? 'active';
    const now = new Date();
    const periodEnd = new Date(now);
    if (billingCycle === 'annual') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const subscription = await this.prisma.tenantSubscription.upsert({
      where: { tenantId },
      update: {
        planId: plan.id,
        status,
        billingCycle,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
      },
      create: {
        tenantId,
        planId: plan.id,
        status,
        billingCycle,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
      include: { plan: true },
    });

    await this.audit?.log({
      tenantId,
      actorId,
      action: 'subscription.assigned',
      entityType: 'TenantSubscription',
      entityId: subscription.id,
      metadata: { planCode: plan.code, billingCycle, status },
    });

    return subscription;
  }

  async checkEntitlement(
    tenantId: string,
    featureKey: string,
  ): Promise<EntitlementCheckResult> {
    const sub = await this.getTenantSubscription(tenantId);
    if (!sub) {
      return {
        allowed: false,
        featureKey,
        planCode: null,
        subscriptionStatus: null,
        reason: 'No active subscription assigned to tenant',
      };
    }

    if (!['active', 'trialing'].includes(sub.status)) {
      return {
        allowed: false,
        featureKey,
        planCode: sub.plan.code,
        subscriptionStatus: sub.status,
        reason: `Subscription is in "${sub.status}" status`,
      };
    }

    const features = (sub.plan.features as Record<string, unknown>) ?? {};
    const allowed = features[featureKey] === true;

    return {
      allowed,
      featureKey,
      planCode: sub.plan.code,
      subscriptionStatus: sub.status,
      ...(allowed
        ? {}
        : {
            reason: `Feature "${featureKey}" is not included in plan "${sub.plan.code}"`,
          }),
    };
  }

  async assertEntitlement(tenantId: string, featureKey: string): Promise<void> {
    const check = await this.checkEntitlement(tenantId, featureKey);
    if (!check.allowed) {
      throw new ForbiddenException(
        check.reason ?? `Feature "${featureKey}" requires a higher subscription plan`,
      );
    }
  }

  private getCurrentPeriodKey(): string {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  async recordUsage(
    tenantId: string,
    dto: RecordUsageDto,
  ): Promise<UsageMeterResult> {
    const periodKey = dto.periodKey ?? this.getCurrentPeriodKey();
    const delta = dto.delta ?? 1;

    const meter = await this.prisma.usageMeter.upsert({
      where: {
        tenantId_metricKey_periodKey: {
          tenantId,
          metricKey: dto.metricKey,
          periodKey,
        },
      },
      update: {
        currentCount: { increment: delta },
      },
      create: {
        tenantId,
        metricKey: dto.metricKey,
        periodKey,
        currentCount: delta,
      },
    });

    const sub = await this.getTenantSubscription(tenantId);
    const limits = (sub?.plan.limits as Record<string, unknown>) ?? {};
    const rawLimit = limits[dto.metricKey];
    const limit = typeof rawLimit === 'number' ? rawLimit : null;
    const remaining = limit !== null ? Math.max(0, limit - meter.currentCount) : null;
    const exceeded = limit !== null ? meter.currentCount > limit : false;

    return {
      metricKey: meter.metricKey,
      periodKey: meter.periodKey,
      currentCount: meter.currentCount,
      limit,
      remaining,
      exceeded,
    };
  }

  async getTenantUsageSummary(tenantId: string) {
    const periodKey = this.getCurrentPeriodKey();
    const [subscription, meters] = await Promise.all([
      this.getTenantSubscription(tenantId),
      this.prisma.usageMeter.findMany({
        where: { tenantId, periodKey },
      }),
    ]);

    const limits = (subscription?.plan.limits as Record<string, unknown>) ?? {};
    const usage = meters.map((m) => {
      const rawLimit = limits[m.metricKey];
      const limit = typeof rawLimit === 'number' ? rawLimit : null;
      return {
        metricKey: m.metricKey,
        periodKey: m.periodKey,
        currentCount: m.currentCount,
        limit,
        remaining: limit !== null ? Math.max(0, limit - m.currentCount) : null,
        exceeded: limit !== null ? m.currentCount > limit : false,
      };
    });

    return {
      tenantId,
      periodKey,
      subscription,
      usage,
    };
  }

  async selfServeOnboard(actor: AuthenticatedUser, dto: SelfServeOnboardDto) {
    const planCode = dto.planCode ?? 'starter';
    const billingCycle = dto.billingCycle ?? 'monthly';

    let plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: planCode },
    });
    if (!plan && planCode === 'starter') {
      const seeded = await this.seedDefaultPlans();
      plan = seeded.find((p) => p.code === 'starter') ?? null;
    }
    if (!plan || !plan.isActive) {
      throw new NotFoundException(`Active subscription plan "${planCode}" not found`);
    }

    const existingSlug = await this.prisma.tenant.findUnique({
      where: { slug: dto.slug },
    });
    if (existingSlug) {
      throw new ConflictException(`Tenant slug "${dto.slug}" is already taken`);
    }

    const now = new Date();
    const periodEnd = new Date(now);
    if (billingCycle === 'annual') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const amountMwk =
      billingCycle === 'annual' ? plan.annualPriceMwk : plan.monthlyPriceMwk;
    const isFree = amountMwk <= 0;

    const organization = await this.prisma.organization.create({
      data: {
        name: dto.organizationName,
        slug: `${dto.slug}-org-${Date.now().toString(36)}`,
        ownerEmail: actor.email,
        businessType: 'restaurant',
        country: 'MW',
        currency: 'MWK',
        locale: 'en',
      },
    });

    const tenant = await this.prisma.tenant.create({
      data: {
        organizationId: organization.id,
        name: dto.tenantName,
        slug: dto.slug,
        currency: 'MWK',
        locale: 'en',
        approvalStatus: 'approved',
        isActive: true,
      },
    });

    const branch = await this.prisma.branch.create({
      data: {
        tenantId: tenant.id,
        name: `${dto.tenantName} Main`,
        city: dto.city ?? 'Blantyre',
        phone: dto.phone ?? null,
        isActive: true,
      },
    });

    const restaurant = await this.prisma.restaurant.create({
      data: {
        tenantId: tenant.id,
        name: dto.tenantName,
        city: dto.city ?? 'Blantyre',
        phone: dto.phone ?? null,
        isActive: true,
      },
    });

    await this.prisma.tenantMembership.create({
      data: {
        userId: actor.id,
        tenantId: tenant.id,
        role: 'owner',
        isActive: true,
      },
    });

    const subscription = await this.prisma.tenantSubscription.create({
      data: {
        tenantId: tenant.id,
        planId: plan.id,
        status: isFree ? 'active' : 'trialing',
        billingCycle,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
      include: { plan: true },
    });

    let invoice = await this.prisma.subscriptionInvoice.create({
      data: {
        tenantId: tenant.id,
        subscriptionId: subscription.id,
        planCode: plan.code,
        billingCycle,
        amountMwk,
        currency: plan.currency || 'MWK',
        status: isFree ? 'paid' : 'pending',
        paidAt: isFree ? now : null,
        periodStart: now,
        periodEnd,
      },
    });

    let paymentUrl: string | undefined;
    if (!isFree && dto.paymentMethod) {
      const paymentResult = await this.initiateInvoicePayment(
        invoice.id,
        tenant.id,
        amountMwk,
        plan.currency || 'MWK',
        actor.email,
        dto.paymentMethod,
        dto.paymentPhone ?? dto.phone,
        dto.returnUrl,
      );
      invoice = paymentResult.invoice;
      paymentUrl = paymentResult.paymentUrl;
    }

    await this.audit?.log({
      tenantId: tenant.id,
      actorId: actor.id,
      action: 'tenant.self_onboarded',
      entityType: 'Tenant',
      entityId: tenant.id,
      metadata: { planCode: plan.code, billingCycle, amountMwk },
    });

    return {
      organization,
      tenant,
      branch,
      restaurant,
      subscription,
      invoice,
      ...(paymentUrl ? { paymentUrl } : {}),
    };
  }

  async createBillingCheckout(
    tenantId: string,
    actorEmail: string | undefined,
    dto: CreateSubscriptionCheckoutDto,
  ) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: dto.planCode },
    });
    if (!plan || !plan.isActive) {
      throw new NotFoundException(`Active subscription plan "${dto.planCode}" not found`);
    }

    const billingCycle = dto.billingCycle ?? 'monthly';
    const amountMwk =
      billingCycle === 'annual' ? plan.annualPriceMwk : plan.monthlyPriceMwk;
    const now = new Date();
    const periodEnd = new Date(now);
    if (billingCycle === 'annual') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    let subscription = await this.getTenantSubscription(tenantId);
    if (!subscription) {
      subscription = await this.prisma.tenantSubscription.create({
        data: {
          tenantId,
          planId: plan.id,
          status: amountMwk <= 0 ? 'active' : 'past_due',
          billingCycle,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
        include: { plan: true },
      });
    }

    const invoice = await this.prisma.subscriptionInvoice.create({
      data: {
        tenantId,
        subscriptionId: subscription.id,
        planCode: plan.code,
        billingCycle,
        amountMwk,
        currency: plan.currency || 'MWK',
        status: amountMwk <= 0 ? 'paid' : 'pending',
        paymentMethod: dto.paymentMethod,
        paidAt: amountMwk <= 0 ? now : null,
        periodStart: now,
        periodEnd,
      },
    });

    if (amountMwk <= 0) {
      await this.prisma.tenantSubscription.update({
        where: { id: subscription.id },
        data: { planId: plan.id, status: 'active', billingCycle },
      });
      return { invoice };
    }

    return this.initiateInvoicePayment(
      invoice.id,
      tenantId,
      amountMwk,
      plan.currency || 'MWK',
      actorEmail,
      dto.paymentMethod,
      dto.phone,
      dto.returnUrl,
    );
  }

  private async initiateInvoicePayment(
    invoiceId: string,
    tenantId: string,
    amountMwk: number,
    currency: string,
    actorEmail: string | undefined,
    paymentMethod: 'paychangu' | 'airtel_money' | 'tnm_mpamba',
    phone?: string,
    returnUrl?: string,
  ) {
    if (paymentMethod === 'paychangu') {
      if (!this.paychanguProvider) {
        throw new BadRequestException('Paychangu provider is not configured');
      }
      const res = await this.paychanguProvider.initiate({
        transactionId: invoiceId,
        orderId: invoiceId,
        tenantId,
        amount: amountMwk,
        currency,
        idempotencyKey: `sub_inv_${invoiceId}`,
        metadata: {
          email: actorEmail ?? 'billing@umunthuhub.com',
          returnUrl: returnUrl ?? 'https://admin.umunthuhub.com/billing/return',
          callbackUrl: returnUrl ?? 'https://admin.umunthuhub.com/billing/return',
        },
      });
      const paymentUrl =
        typeof res.metadata?.['paymentUrl'] === 'string'
          ? res.metadata['paymentUrl']
          : undefined;
      const updated = await this.prisma.subscriptionInvoice.update({
        where: { id: invoiceId },
        data: {
          paymentMethod,
          externalRef: res.externalRef ?? null,
          paymentUrl: paymentUrl ?? null,
        },
      });
      return { invoice: updated, paymentUrl };
    }

    if (!this.paychanguDirectProvider) {
      throw new BadRequestException('Mobile money direct charge is not configured');
    }
    if (!phone) {
      throw new BadRequestException('Phone number is required for mobile money billing');
    }

    const res = await this.paychanguDirectProvider.initiate({
      transactionId: invoiceId,
      orderId: invoiceId,
      tenantId,
      amount: amountMwk,
      currency,
      idempotencyKey: `sub_inv_${invoiceId}`,
      metadata: {
        operator: paymentMethod,
        phone,
        email: actorEmail,
      },
    });
    const updated = await this.prisma.subscriptionInvoice.update({
      where: { id: invoiceId },
      data: {
        paymentMethod,
        externalRef: res.externalRef ?? null,
      },
    });
    return { invoice: updated };
  }

  async markInvoicePaid(
    invoiceId: string,
    externalRef?: string,
    actorId?: string,
  ) {
    const invoice = await this.prisma.subscriptionInvoice.findUnique({
      where: { id: invoiceId },
    });
    if (!invoice) {
      throw new NotFoundException('Subscription invoice not found');
    }

    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: invoice.planCode },
    });

    const paidAt = new Date();
    const updatedInvoice = await this.prisma.subscriptionInvoice.update({
      where: { id: invoice.id },
      data: {
        status: 'paid',
        paidAt,
        ...(externalRef ? { externalRef } : {}),
      },
    });

    await this.prisma.tenantSubscription.update({
      where: { id: invoice.subscriptionId },
      data: {
        status: 'active',
        ...(plan ? { planId: plan.id } : {}),
        billingCycle: invoice.billingCycle,
        currentPeriodStart: invoice.periodStart,
        currentPeriodEnd: invoice.periodEnd,
      },
    });

    await this.audit?.log({
      tenantId: invoice.tenantId,
      actorId,
      action: 'subscription.invoice_paid',
      entityType: 'SubscriptionInvoice',
      entityId: invoice.id,
      metadata: { planCode: invoice.planCode, amountMwk: invoice.amountMwk },
    });

    return updatedInvoice;
  }

  async listTenantInvoices(tenantId: string) {
    return this.prisma.subscriptionInvoice.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
