import { createHmac, randomBytes } from 'node:crypto';
import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  CreateWebhookSubscriptionDto,
  OperationalReportQueryDto,
  UpdateWebhookSubscriptionDto,
} from './dto/reporting.dto.js';

@Injectable()
export class ReportingService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async getOperationalReport(
    tenantId: string,
    query: OperationalReportQueryDto = {},
  ) {
    const createdAtFilter =
      query.from || query.to
        ? {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          }
        : undefined;

    const [orders, jobs, transactions, refunds] = await Promise.all([
      this.prisma.order.findMany({
        where: { tenantId, ...(createdAtFilter && { createdAt: createdAtFilter }) },
      }),
      this.prisma.deliveryJob.findMany({
        where: { tenantId, ...(createdAtFilter && { createdAt: createdAtFilter }) },
      }),
      this.prisma.paymentTransaction.findMany({
        where: { tenantId, ...(createdAtFilter && { createdAt: createdAtFilter }) },
      }),
      this.prisma.refund.findMany({
        where: { tenantId, ...(createdAtFilter && { createdAt: createdAtFilter }) },
      }),
    ]);

    const completedOrders = orders.filter((o) => o.status === 'delivered');
    const cancelledOrders = orders.filter((o) => o.status === 'cancelled');
    const activeOrders = orders.filter(
      (o) => !['delivered', 'cancelled'].includes(o.status),
    );
    const grossOrderValue = completedOrders.reduce(
      (sum, o) => sum + Number(o.totalAmount),
      0,
    );
    const averageOrderValue =
      completedOrders.length > 0
        ? Math.round((grossOrderValue / completedOrders.length) * 100) / 100
        : 0;

    const completedJobs = jobs.filter((j) => j.status === 'completed');
    const declinedJobs = jobs.filter((j) => j.status === 'declined');
    const totalPayouts = completedJobs.reduce(
      (sum, j) => sum + Number(j.payoutAmount),
      0,
    );

    const capturedStatuses = new Set(['captured', 'partially_refunded', 'refunded']);
    const capturedAmount = transactions
      .filter((t) => capturedStatuses.has(t.status))
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const codPendingAmount = transactions
      .filter((t) => t.method === 'cod' && t.status === 'pending')
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const refundedAmount = refunds
      .filter((r) => r.status === 'succeeded')
      .reduce((sum, r) => sum + Number(r.amount), 0);

    return {
      tenantId,
      currency: orders[0]?.currency ?? transactions[0]?.currency ?? 'MWK',
      period: {
        from: query.from ?? null,
        to: query.to ?? null,
      },
      orders: {
        totalOrders: orders.length,
        completedOrders: completedOrders.length,
        cancelledOrders: cancelledOrders.length,
        activeOrders: activeOrders.length,
        grossOrderValue,
        averageOrderValue,
      },
      deliveries: {
        totalJobs: jobs.length,
        completedJobs: completedJobs.length,
        declinedJobs: declinedJobs.length,
        totalPayouts,
      },
      payments: {
        capturedAmount,
        codPendingAmount,
        refundedAmount,
        netRevenue: Math.round((capturedAmount - refundedAmount) * 100) / 100,
      },
    };
  }

  async createSubscription(
    tenantId: string,
    actorId: string | undefined,
    dto: CreateWebhookSubscriptionDto,
  ) {
    const secret = dto.secret ?? `whsec_${randomBytes(24).toString('hex')}`;
    const sub = await this.prisma.webhookSubscription.create({
      data: {
        tenantId,
        name: dto.name,
        url: dto.url,
        secret,
        events: dto.events as unknown as Prisma.InputJsonValue,
        isActive: dto.isActive ?? true,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'webhook.subscription.created',
      entityType: 'webhook_subscription',
      entityId: sub.id,
      metadata: { name: sub.name, url: sub.url, events: dto.events },
    });

    return sub;
  }

  async listSubscriptions(tenantId: string) {
    return this.prisma.webhookSubscription.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateSubscription(
    id: string,
    tenantId: string,
    dto: UpdateWebhookSubscriptionDto,
  ) {
    const existing = await this.prisma.webhookSubscription.findUnique({
      where: { id },
    });
    if (!existing || existing.tenantId !== tenantId) {
      throw new NotFoundException(`Webhook subscription ${id} not found`);
    }

    return this.prisma.webhookSubscription.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.url !== undefined && { url: dto.url }),
        ...(dto.events !== undefined && {
          events: dto.events as unknown as Prisma.InputJsonValue,
        }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async deleteSubscription(id: string, tenantId: string) {
    const existing = await this.prisma.webhookSubscription.findUnique({
      where: { id },
    });
    if (!existing || existing.tenantId !== tenantId) {
      throw new NotFoundException(`Webhook subscription ${id} not found`);
    }
    await this.prisma.webhookSubscription.delete({ where: { id } });
    return { deleted: true, id };
  }

  /**
   * Signs and dispatches an outbound webhook event to all active tenant
   * subscriptions matching `event` (or `'*'`).
   */
  async dispatchEvent(
    tenantId: string,
    event: string,
    payload: Record<string, unknown>,
  ) {
    const subscriptions = await this.prisma.webhookSubscription.findMany({
      where: { tenantId, isActive: true },
    });

    const matching = subscriptions.filter((sub) => {
      const events = Array.isArray(sub.events) ? (sub.events as string[]) : [];
      return events.includes('*') || events.includes(event);
    });

    const envelope = {
      event,
      tenantId,
      timestamp: new Date().toISOString(),
      data: payload,
    };
    const serialized = JSON.stringify(envelope);

    const results = [];
    for (const sub of matching) {
      const signature = this.signPayload(serialized, sub.secret);
      let status: 'delivered' | 'failed' = 'failed';
      let responseStatus: number | null = null;
      let errorMessage: string | null = null;

      try {
        const resp = await fetch(sub.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Umunthuhub-Event': event,
            'X-Umunthuhub-Signature': signature,
          },
          body: serialized,
        });
        responseStatus = resp.status;
        status = resp.ok ? 'delivered' : 'failed';
        if (!resp.ok) {
          errorMessage = `HTTP ${resp.status}`;
        }
      } catch (err) {
        errorMessage = err instanceof Error ? err.message : 'Network error';
      }

      const log = await this.prisma.webhookDeliveryLog.create({
        data: {
          tenantId,
          subscriptionId: sub.id,
          event,
          payload: envelope as unknown as Prisma.InputJsonValue,
          responseStatus,
          status,
          errorMessage,
          deliveredAt: status === 'delivered' ? new Date() : null,
        },
      });
      results.push(log);
    }

    return results;
  }

  async listDeliveryLogs(tenantId: string, subscriptionId?: string) {
    return this.prisma.webhookDeliveryLog.findMany({
      where: {
        tenantId,
        ...(subscriptionId ? { subscriptionId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  signPayload(serializedPayload: string, secret: string): string {
    return createHmac('sha256', secret)
      .update(serializedPayload)
      .digest('hex');
  }
}
