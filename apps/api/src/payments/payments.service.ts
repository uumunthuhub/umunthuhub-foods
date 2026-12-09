import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  LedgerEntryType,
  PaymentProvider,
  PaymentStatus,
} from './payment-provider.interface.js';
import { CodPaymentProvider } from './providers/cod-payment.provider.js';
import { PaychanguPaymentProvider } from './providers/paychangu-payment.provider.js';
import { PaychanguDirectProvider } from './providers/paychangu-direct.provider.js';
import type {
  InitiateCodPaymentDto,
  InitiateMobileMoneyDto,
  InitiatePaychanguPaymentDto,
  MarkCodCollectedDto,
  PaychanguCheckoutResponseDto,
  PaychanguWebhookPayload,
  RequestRefundDto,
  DecideRefundDto,
  ReconcileRefundDto,
} from './dto/payment.dto.js';

export interface PaymentTransactionRecord {
  id: string;
  tenantId: string;
  orderId: string;
  provider: string;
  method: string;
  status: PaymentStatus;
  amount: number;
  currency: string;
  idempotencyKey: string | null;
  externalRef: string | null;
  collectedByRiderId: string | null;
  collectedAt: Date | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class PaymentsService {
  private readonly providers = new Map<string, PaymentProvider>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CodPaymentProvider) private readonly codProvider: CodPaymentProvider,
    @Inject(PaychanguPaymentProvider)
    private readonly paychanguProvider: PaychanguPaymentProvider,
    @Optional()
    @Inject(PaychanguDirectProvider)
    private readonly paychanguDirectProvider?: PaychanguDirectProvider,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {
    this.providers.set(codProvider.providerId, codProvider);
    this.providers.set(paychanguProvider.providerId, paychanguProvider);
    if (paychanguDirectProvider) {
      this.providers.set(
        paychanguDirectProvider.providerId,
        paychanguDirectProvider,
      );
    }
  }

  /**
   * Initiates a Cash-on-Delivery (COD) payment for an order.
   * Supports idempotency keys to safely retry without duplicate transactions.
   */
  async initiateCod(
    customerId: string,
    tenantId: string,
    dto: InitiateCodPaymentDto,
  ): Promise<PaymentTransactionRecord> {
    if (dto.idempotencyKey) {
      const existing = await this.prisma.paymentTransaction.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) {
        if (existing.tenantId !== tenantId) {
          throw new NotFoundException('Payment transaction not found');
        }
        return this.mapToTransaction(existing);
      }
    }

    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
    });
    if (!order || order.tenantId !== tenantId) {
      throw new NotFoundException('Order not found');
    }
    if (order.customerId && order.customerId !== customerId) {
      throw new ForbiddenException('Cannot initiate payment for another customer order');
    }
    if (!['incoming', 'accepted'].includes(order.status)) {
      throw new BadRequestException(
        `Cannot initiate COD payment for order in "${order.status}" status`,
      );
    }

    const currency = order.currency || 'MWK';
    const providerResult = await this.codProvider.initiate({
      transactionId: dto.orderId,
      orderId: order.id,
      tenantId,
      amount: order.totalAmount,
      currency,
      idempotencyKey: dto.idempotencyKey,
      metadata: dto.note ? { note: dto.note } : undefined,
    });

    const created = await this.prisma.paymentTransaction.create({
      data: {
        tenantId,
        orderId: order.id,
        provider: this.codProvider.providerId,
        method: 'cod',
        status: providerResult.status,
        amount: order.totalAmount,
        currency,
        idempotencyKey: dto.idempotencyKey ?? null,
        externalRef: providerResult.externalRef ?? null,
        metadata: (providerResult.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    await this.addLedgerEntry(
      created.id,
      tenantId,
      'charge_initiated',
      order.totalAmount,
      currency,
      customerId,
      dto.note ?? 'COD payment initiated',
    );

    await this.auditService?.log({
      tenantId,
      actorId: customerId,
      action: 'payment.cod.initiated',
      entityType: 'payment_transaction',
      entityId: created.id,
      metadata: { orderId: order.id, amount: order.totalAmount, currency },
    });

    return this.mapToTransaction(created);
  }

  /**
   * Marks a pending COD payment as collected by the rider and marks the order delivered.
   */
  async markCodCollected(
    transactionId: string,
    riderId: string,
    tenantId: string,
    dto: MarkCodCollectedDto,
  ): Promise<PaymentTransactionRecord> {
    const tx = await this.prisma.paymentTransaction.findUnique({
      where: { id: transactionId },
    });
    if (!tx) {
      throw new NotFoundException('Payment transaction not found');
    }
    if (tx.tenantId !== tenantId) {
      throw new ForbiddenException('Cross-tenant payment access denied');
    }
    if (tx.status !== 'pending') {
      throw new BadRequestException(
        `Cannot collect COD payment in "${tx.status}" status`,
      );
    }

    const collectedAt = new Date();
    const existingMeta = (tx.metadata as Record<string, unknown>) ?? {};
    const updatedMeta: Record<string, unknown> = {
      ...existingMeta,
      ...(dto.amountCollected !== undefined && {
        amountCollected: dto.amountCollected,
      }),
      ...(dto.note !== undefined && { collectionNote: dto.note }),
    };

    const updated = await this.prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: 'captured',
        collectedByRiderId: riderId,
        collectedAt,
        metadata: updatedMeta as Prisma.InputJsonValue,
      },
    });

    const order = await this.prisma.order.findUnique({
      where: { id: tx.orderId },
    });
    if (order && order.status !== 'delivered' && order.status !== 'cancelled') {
      await this.prisma.order.update({
        where: { id: order.id },
        data: { status: 'delivered' },
      });
    }

    const collectedAmount = dto.amountCollected ?? tx.amount;
    await this.addLedgerEntry(
      tx.id,
      tenantId,
      'cod_collected',
      collectedAmount,
      tx.currency,
      riderId,
      dto.note ?? 'Cash collected by rider',
    );

    await this.auditService?.log({
      tenantId,
      actorId: riderId,
      action: 'payment.cod.collected',
      entityType: 'payment_transaction',
      entityId: tx.id,
      metadata: {
        orderId: tx.orderId,
        amountCollected: collectedAmount,
        currency: tx.currency,
      },
    });

    return this.mapToTransaction(updated);
  }

  /**
   * Initiates a Paychangu hosted-checkout payment session for an order.
   */
  async initiatePaychangu(
    customerId: string,
    tenantId: string,
    customerEmail: string | undefined,
    dto: InitiatePaychanguPaymentDto,
  ): Promise<PaychanguCheckoutResponseDto> {
    if (dto.idempotencyKey) {
      const existing = await this.prisma.paymentTransaction.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) {
        if (existing.tenantId !== tenantId) {
          throw new NotFoundException('Payment transaction not found');
        }
        const meta = (existing.metadata as Record<string, unknown>) ?? {};
        return {
          paymentUrl: String(meta['paymentUrl'] ?? ''),
          transactionId: existing.id,
          txRef: existing.externalRef ?? '',
        };
      }
    }

    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
    });
    if (!order || order.tenantId !== tenantId) {
      throw new NotFoundException('Order not found');
    }
    if (order.customerId && order.customerId !== customerId) {
      throw new ForbiddenException('Cannot initiate payment for another customer order');
    }
    if (!['incoming', 'accepted'].includes(order.status)) {
      throw new BadRequestException(
        `Cannot initiate Paychangu payment for order in "${order.status}" status`,
      );
    }

    const currency = order.currency || 'MWK';
    const created = await this.prisma.paymentTransaction.create({
      data: {
        tenantId,
        orderId: order.id,
        provider: this.paychanguProvider.providerId,
        method: 'paychangu',
        status: 'pending',
        amount: order.totalAmount,
        currency,
        idempotencyKey: dto.idempotencyKey ?? null,
        metadata: {} as Prisma.InputJsonValue,
      },
    });

    const initResult = await this.paychanguProvider.initiate({
      transactionId: created.id,
      orderId: order.id,
      tenantId,
      amount: order.totalAmount,
      currency,
      idempotencyKey: dto.idempotencyKey,
      metadata: {
        returnUrl: dto.returnUrl,
        callbackUrl: dto.callbackUrl,
        ...(customerEmail && { email: customerEmail }),
        ...(dto.firstName && { firstName: dto.firstName }),
        ...(dto.lastName && { lastName: dto.lastName }),
      },
    });

    if (initResult.status === 'failed') {
      await this.prisma.paymentTransaction.update({
        where: { id: created.id },
        data: {
          status: 'failed',
          metadata: (initResult.metadata ?? {}) as Prisma.InputJsonValue,
        },
      });
      await this.addLedgerEntry(
        created.id,
        tenantId,
        'failed',
        order.totalAmount,
        currency,
        customerId,
        'Paychangu initiation failed',
      );
      throw new BadRequestException('Failed to initiate Paychangu checkout');
    }

    const updated = await this.prisma.paymentTransaction.update({
      where: { id: created.id },
      data: {
        externalRef: initResult.externalRef ?? null,
        metadata: (initResult.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    await this.addLedgerEntry(
      updated.id,
      tenantId,
      'charge_initiated',
      order.totalAmount,
      currency,
      customerId,
      'Paychangu checkout initiated',
    );

    await this.auditService?.log({
      tenantId,
      actorId: customerId,
      action: 'payment.paychangu.initiated',
      entityType: 'payment_transaction',
      entityId: updated.id,
      metadata: {
        orderId: order.id,
        txRef: updated.externalRef,
        amount: order.totalAmount,
        currency,
      },
    });

    const meta = (updated.metadata as Record<string, unknown>) ?? {};
    return {
      paymentUrl: String(meta['paymentUrl'] ?? ''),
      transactionId: updated.id,
      txRef: updated.externalRef ?? '',
    };
  }

  /**
   * Initiates a regional Mobile Money Direct Charge (Airtel Money or TNM Mpamba).
   */
  async initiateMobileMoney(
    customerId: string,
    tenantId: string,
    customerEmail: string | undefined,
    dto: InitiateMobileMoneyDto,
  ): Promise<PaymentTransactionRecord> {
    if (!this.paychanguDirectProvider) {
      throw new BadRequestException('Mobile money direct charge is not enabled');
    }

    if (dto.idempotencyKey) {
      const existing = await this.prisma.paymentTransaction.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) {
        if (existing.tenantId !== tenantId) {
          throw new NotFoundException('Payment transaction not found');
        }
        return this.mapToTransaction(existing);
      }
    }

    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
    });
    if (!order || order.tenantId !== tenantId) {
      throw new NotFoundException('Order not found');
    }
    if (order.customerId && order.customerId !== customerId) {
      throw new ForbiddenException('Cannot initiate payment for another customer order');
    }
    if (!['incoming', 'accepted'].includes(order.status)) {
      throw new BadRequestException(
        `Cannot initiate mobile money payment for order in "${order.status}" status`,
      );
    }

    const currency = order.currency || 'MWK';
    const created = await this.prisma.paymentTransaction.create({
      data: {
        tenantId,
        orderId: order.id,
        provider: this.paychanguDirectProvider.providerId,
        method: dto.operator,
        status: 'pending',
        amount: order.totalAmount,
        currency,
        idempotencyKey: dto.idempotencyKey ?? null,
        metadata: { operator: dto.operator, phone: dto.phone } as Prisma.InputJsonValue,
      },
    });

    const result = await this.paychanguDirectProvider.initiate({
      transactionId: created.id,
      orderId: order.id,
      tenantId,
      amount: order.totalAmount,
      currency,
      idempotencyKey: dto.idempotencyKey,
      metadata: {
        operator: dto.operator,
        phone: dto.phone,
        ...(customerEmail && { email: customerEmail }),
      },
    });

    if (result.status === 'failed') {
      await this.prisma.paymentTransaction.update({
        where: { id: created.id },
        data: {
          status: 'failed',
          metadata: (result.metadata ?? {}) as Prisma.InputJsonValue,
        },
      });
      throw new BadRequestException(
        String(result.metadata?.['error'] ?? 'Failed to initiate mobile money payment'),
      );
    }

    const updated = await this.prisma.paymentTransaction.update({
      where: { id: created.id },
      data: {
        externalRef: result.externalRef ?? null,
        metadata: (result.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    await this.addLedgerEntry(
      updated.id,
      tenantId,
      'charge_initiated',
      order.totalAmount,
      currency,
      customerId,
      `${dto.operator} payment initiated`,
    );

    await this.auditService?.log({
      tenantId,
      actorId: customerId,
      action: 'payment.mobile_money.initiated',
      entityType: 'payment_transaction',
      entityId: updated.id,
      metadata: { orderId: order.id, operator: dto.operator, amount: order.totalAmount },
    });

    return this.mapToTransaction(updated);
  }

  /**
   * Handles incoming Paychangu webhooks:
   * 1. Verifies HMAC-SHA256 signature
   * 2. Re-queries Paychangu's verify-payment endpoint (never trusts payload alone)
   * 3. Idempotently reconciles transaction status and appends ledger entry
   */
  async handlePaychanguWebhook(
    payload: PaychanguWebhookPayload,
    signature: string,
  ): Promise<{ received: boolean; status: PaymentStatus }> {
    const serialized = JSON.stringify(payload.data ?? {});
    const isValid = await this.paychanguProvider.verifyWebhookSignature(
      serialized,
      signature,
    );
    if (!isValid) {
      throw new UnauthorizedException('Invalid Paychangu webhook signature');
    }

    const txRef = payload.data?.tx_ref;
    if (!txRef) {
      throw new BadRequestException('Missing tx_ref in webhook payload');
    }

    const tx = await this.prisma.paymentTransaction.findFirst({
      where: { externalRef: txRef, provider: this.paychanguProvider.providerId },
    });
    if (!tx) {
      throw new NotFoundException('Payment transaction not found');
    }

    const verifyResult = await this.paychanguProvider.verify(txRef);
    if (tx.status === 'captured' && verifyResult.status === 'captured') {
      return { received: true, status: 'captured' };
    }

    const existingMeta = (tx.metadata as Record<string, unknown>) ?? {};
    await this.prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: verifyResult.status,
        metadata: {
          ...existingMeta,
          webhookEvent: payload.event,
          verifiedAt: new Date().toISOString(),
        } as Prisma.InputJsonValue,
      },
    });

    const ledgerType: LedgerEntryType =
      verifyResult.status === 'captured'
        ? 'captured'
        : verifyResult.status === 'cancelled'
          ? 'cancelled'
          : 'failed';

    await this.addLedgerEntry(
      tx.id,
      tx.tenantId,
      ledgerType,
      tx.amount,
      tx.currency,
      undefined,
      `Paychangu webhook reconciliation: ${verifyResult.status}`,
    );

    await this.auditService?.log({
      tenantId: tx.tenantId,
      action: 'payment.paychangu.webhook',
      entityType: 'payment_transaction',
      entityId: tx.id,
      metadata: {
        txRef,
        event: payload.event,
        status: verifyResult.status,
      },
    });

    return { received: true, status: verifyResult.status };
  }

  /**
   * Manually verifies a Paychangu transaction status against Paychangu's API.
   */
  async verifyPaychangu(
    transactionId: string,
    tenantId: string,
  ): Promise<PaymentTransactionRecord> {
    const tx = await this.prisma.paymentTransaction.findUnique({
      where: { id: transactionId },
    });
    if (!tx || tx.tenantId !== tenantId) {
      throw new NotFoundException('Payment transaction not found');
    }
    if (!tx.externalRef) {
      throw new BadRequestException('Transaction has no external reference');
    }

    const verifyResult = await this.paychanguProvider.verify(tx.externalRef);
    if (verifyResult.status !== tx.status) {
      const updated = await this.prisma.paymentTransaction.update({
        where: { id: tx.id },
        data: { status: verifyResult.status },
      });

      const ledgerType: LedgerEntryType =
        verifyResult.status === 'captured'
          ? 'captured'
          : verifyResult.status === 'cancelled'
            ? 'cancelled'
            : verifyResult.status === 'failed'
              ? 'failed'
              : 'charge_initiated';

      await this.addLedgerEntry(
        tx.id,
        tenantId,
        ledgerType,
        tx.amount,
        tx.currency,
        undefined,
        `Manual verification updated status to ${verifyResult.status}`,
      );

      return this.mapToTransaction(updated);
    }

    return this.mapToTransaction(tx);
  }

  async requestRefund(
    transactionId: string,
    requesterId: string,
    tenantId: string,
    dto: RequestRefundDto,
  ) {
    if (dto.idempotencyKey) {
      const existing = await this.prisma.refund.findUnique({ where: { idempotencyKey: dto.idempotencyKey } });
      if (existing) {
        if (existing.tenantId !== tenantId) throw new NotFoundException('Refund not found');
        return existing;
      }
    }

    const tx = await this.prisma.paymentTransaction.findUnique({ where: { id: transactionId } });
    if (!tx || tx.tenantId !== tenantId) throw new NotFoundException('Payment transaction not found');
    if (!['captured', 'partially_refunded'].includes(tx.status)) {
      throw new BadRequestException(`Cannot refund payment in "${tx.status}" status`);
    }
    const reserved = await this.prisma.refund.findMany({
      where: { transactionId, tenantId, status: { notIn: ['rejected', 'failed'] } },
    });
    const remaining = Math.round((tx.amount - reserved.reduce((sum: number, refund: { amount: number }) => sum + refund.amount, 0)) * 100) / 100;
    const amount = dto.amount ?? remaining;
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
      throw new BadRequestException(`Refund amount must be greater than zero and no more than ${remaining}`);
    }
    const refund = await this.prisma.refund.create({
      data: { tenantId, transactionId, amount, currency: tx.currency, reason: dto.reason, requestedBy: requesterId, idempotencyKey: dto.idempotencyKey ?? null },
    });
    await this.addLedgerEntry(transactionId, tenantId, 'refund_requested', amount, tx.currency, requesterId, dto.reason);
    await this.auditService?.log({ tenantId, actorId: requesterId, action: 'payment.refund.requested', entityType: 'refund', entityId: refund.id, metadata: { transactionId, amount, currency: tx.currency, reason: dto.reason } });
    return refund;
  }

  async decideRefund(
    refundId: string, actorId: string, tenantId: string, dto: DecideRefundDto,
  ) {
    const refund = await this.prisma.refund.findUnique({ where: { id: refundId } });
    if (!refund || refund.tenantId !== tenantId) throw new NotFoundException('Refund not found');
    if (refund.status !== 'pending_approval') throw new BadRequestException(`Refund is already ${refund.status}`);
    if (dto.decision === 'reject') {
      const updated = await this.prisma.refund.update({ where: { id: refund.id }, data: { status: 'rejected', approvedBy: actorId, processedAt: new Date() } });
      await this.addLedgerEntry(refund.transactionId, tenantId, 'refund_rejected', refund.amount, refund.currency, actorId, dto.note ?? refund.reason);
      await this.auditService?.log({ tenantId, actorId, action: 'payment.refund.rejected', entityType: 'refund', entityId: refund.id, metadata: { amount: refund.amount, note: dto.note } });
      return updated;
    }

    const tx = await this.prisma.paymentTransaction.findUnique({ where: { id: refund.transactionId } });
    if (!tx || tx.tenantId !== tenantId) throw new NotFoundException('Payment transaction not found');
    if (!['captured', 'partially_refunded'].includes(tx.status)) throw new BadRequestException('Payment is no longer refundable');
    const provider = this.providers.get(tx.provider);
    if (!provider) throw new BadRequestException(`Refunds are not supported for provider "${tx.provider}"`);
    const result = await provider.refund(tx.externalRef ?? tx.id, refund.amount, refund.currency, refund.reason);
    const succeeded = result.status === 'refunded' || result.status === 'partially_refunded';
    const updated = await this.prisma.refund.update({
      where: { id: refund.id },
      data: { status: succeeded ? 'succeeded' : 'processing', approvedBy: actorId, providerRef: result.externalRef ?? null, processedAt: succeeded ? new Date() : null },
    });
    if (succeeded) {
      const previous = await this.prisma.refund.findMany({ where: { transactionId: tx.id, tenantId, status: 'succeeded', id: { not: refund.id } } });
      const refundedTotal = previous.reduce((sum: number, item: { amount: number }) => sum + item.amount, 0) + refund.amount;
      const paymentStatus = refundedTotal >= tx.amount ? 'refunded' : 'partially_refunded';
      await this.prisma.paymentTransaction.update({ where: { id: tx.id }, data: { status: paymentStatus } });
      await this.addLedgerEntry(tx.id, tenantId, 'refund', refund.amount, refund.currency, actorId, dto.note ?? refund.reason);
    } else {
      await this.addLedgerEntry(tx.id, tenantId, 'refund_requested', refund.amount, refund.currency, actorId, 'Approved; manual provider refund is awaiting reconciliation');
    }
    await this.auditService?.log({ tenantId, actorId, action: 'payment.refund.approved', entityType: 'refund', entityId: refund.id, metadata: { transactionId: tx.id, amount: refund.amount, providerStatus: result.status, status: updated.status } });
    return updated;
  }

  async reconcileRefund(
    refundId: string, actorId: string, tenantId: string, dto: ReconcileRefundDto,
  ) {
    const refund = await this.prisma.refund.findUnique({ where: { id: refundId } });
    if (!refund || refund.tenantId !== tenantId) throw new NotFoundException('Refund not found');
    if (refund.status !== 'processing') throw new BadRequestException('Only refunds awaiting provider reconciliation can be reconciled');
    const tx = await this.prisma.paymentTransaction.findUnique({ where: { id: refund.transactionId } });
    if (!tx || tx.tenantId !== tenantId) throw new NotFoundException('Payment transaction not found');
    const updated = await this.prisma.refund.update({ where: { id: refund.id }, data: { status: dto.outcome, providerRef: dto.providerRef, processedAt: new Date() } });
    if (dto.outcome === 'succeeded') {
      const successes = await this.prisma.refund.findMany({ where: { transactionId: tx.id, tenantId, status: 'succeeded' } });
      const total = successes.reduce((sum: number, item: { amount: number }) => sum + item.amount, 0);
      await this.prisma.paymentTransaction.update({ where: { id: tx.id }, data: { status: total >= tx.amount ? 'refunded' : 'partially_refunded' } });
      await this.addLedgerEntry(tx.id, tenantId, 'refund', refund.amount, refund.currency, actorId, dto.note ?? 'Provider refund reconciled as succeeded');
    } else {
      await this.addLedgerEntry(tx.id, tenantId, 'refund_failed', refund.amount, refund.currency, actorId, dto.note ?? 'Provider refund reconciled as failed');
    }
    await this.auditService?.log({ tenantId, actorId, action: `payment.refund.reconciled.${dto.outcome}`, entityType: 'refund', entityId: refund.id, metadata: { transactionId: tx.id, amount: refund.amount, providerRef: dto.providerRef, note: dto.note } });
    return updated;
  }

  async listRefunds(
    tenantId: string,
    filters?: { status?: string; transactionId?: string },
  ) {
    return this.prisma.refund.findMany({
      where: {
        tenantId,
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.transactionId ? { transactionId: filters.transactionId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getReconciliationSummary(tenantId: string) {
    const [transactions, refunds, ledgerEntries] = await Promise.all([
      this.prisma.paymentTransaction.findMany({ where: { tenantId } }),
      this.prisma.refund.findMany({ where: { tenantId } }),
      this.prisma.paymentLedgerEntry.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

    const capturedStatuses = new Set(['captured', 'partially_refunded', 'refunded']);
    const grossCaptured = transactions
      .filter((t) => capturedStatuses.has(t.status))
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const codPending = transactions
      .filter((t) => t.method === 'cod' && t.status === 'pending')
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const codCollected = transactions
      .filter((t) => t.method === 'cod' && capturedStatuses.has(t.status))
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const paychanguCaptured = transactions
      .filter((t) => t.method === 'paychangu' && capturedStatuses.has(t.status))
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const totalRefunded = refunds
      .filter((r) => r.status === 'succeeded')
      .reduce((sum, r) => sum + Number(r.amount), 0);
    const pendingRefundsCount = refunds.filter((r) =>
      ['pending_approval', 'processing'].includes(r.status),
    ).length;

    return {
      tenantId,
      currency: transactions[0]?.currency ?? 'MWK',
      grossCaptured,
      totalRefunded,
      netSettled: Math.round((grossCaptured - totalRefunded) * 100) / 100,
      codPending,
      codCollected,
      paychanguCaptured,
      pendingRefundsCount,
      totalTransactions: transactions.length,
      recentLedgerEntries: ledgerEntries,
    };
  }

  async findByOrder(
    orderId: string,
    tenantId: string,
  ): Promise<PaymentTransactionRecord[]> {
    const transactions = await this.prisma.paymentTransaction.findMany({
      where: { orderId, tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return transactions.map((t) => this.mapToTransaction(t));
  }

  async findById(
    id: string,
    tenantId: string,
  ): Promise<PaymentTransactionRecord> {
    const tx = await this.prisma.paymentTransaction.findUnique({
      where: { id },
    });
    if (!tx || tx.tenantId !== tenantId) {
      throw new NotFoundException('Payment transaction not found');
    }
    return this.mapToTransaction(tx);
  }

  private async addLedgerEntry(
    transactionId: string,
    tenantId: string,
    entryType: LedgerEntryType,
    amount: number,
    currency: string,
    actorId?: string,
    note?: string,
  ): Promise<void> {
    await this.prisma.paymentLedgerEntry.create({
      data: {
        tenantId,
        transactionId,
        entryType,
        amount,
        currency,
        actorId: actorId ?? null,
        note: note ?? null,
      },
    });
  }

  private mapToTransaction(raw: {
    id: string;
    tenantId: string;
    orderId: string;
    provider: string;
    method: string;
    status: string;
    amount: number;
    currency: string;
    idempotencyKey: string | null;
    externalRef: string | null;
    collectedByRiderId: string | null;
    collectedAt: Date | null;
    metadata: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): PaymentTransactionRecord {
    return {
      id: raw.id,
      tenantId: raw.tenantId,
      orderId: raw.orderId,
      provider: raw.provider,
      method: raw.method,
      status: raw.status as PaymentStatus,
      amount: raw.amount,
      currency: raw.currency,
      idempotencyKey: raw.idempotencyKey,
      externalRef: raw.externalRef,
      collectedByRiderId: raw.collectedByRiderId,
      collectedAt: raw.collectedAt,
      metadata: (raw.metadata as Record<string, unknown>) ?? {},
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  }
}
