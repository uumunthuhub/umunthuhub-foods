import { createHash, randomBytes } from "node:crypto";
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../common/prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type {
  CreatePromotionDto,
  TrackAbandonedCartDto,
} from "./dto/marketing.dto.js";

@Injectable()
export class MarketingService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional()
    @Inject(AuditService)
    private readonly auditService?: AuditService,
    @Optional()
    @Inject(NotificationsService)
    private readonly notificationsService?: NotificationsService,
  ) {}

  // ── Promotions ────────────────────────────────────────────────────────────

  async createPromotion(
    tenantId: string,
    actorId: string | undefined,
    dto: CreatePromotionDto,
  ) {
    const code = dto.code.trim().toUpperCase();
    const promo = await this.prisma.promotion.create({
      data: {
        tenantId,
        code,
        description: dto.description ?? null,
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        minOrder: dto.minOrder ?? 0,
        maxDiscount: dto.maxDiscount ?? null,
        usageLimit: dto.usageLimit ?? 1000,
        targetSegment: dto.targetSegment ?? "all",
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: "marketing.promotion.created",
      entityType: "promotion",
      entityId: promo.id,
      metadata: {
        code,
        discountType: dto.discountType,
        discountValue: dto.discountValue,
      },
    });

    return promo;
  }

  async listPromotions(tenantId: string) {
    return this.prisma.promotion.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
    });
  }

  async togglePromotion(id: string, tenantId: string) {
    const promo = await this.prisma.promotion.findUnique({ where: { id } });
    if (!promo || promo.tenantId !== tenantId) {
      throw new NotFoundException(`Promotion ${id} not found`);
    }
    return this.prisma.promotion.update({
      where: { id },
      data: { isActive: !promo.isActive },
    });
  }

  async validatePromoCode(
    tenantId: string,
    code: string,
    subtotal: number,
    customerId: string,
  ) {
    const clean = code.trim().toUpperCase();
    const promo = await this.prisma.promotion.findFirst({
      where: { tenantId, code: clean },
    });
    const codeHash = createHash("sha256").update(clean).digest("hex");
    const recordFailedAttempt = (outcome: string) =>
      this.prisma.promotionAttempt.create({
        data: {
          tenantId,
          customerId,
          promotionId: promo?.id ?? null,
          codeHash,
          outcome,
        },
      });

    if (!promo || !promo.isActive) {
      await recordFailedAttempt("invalid");
      throw new BadRequestException("Invalid or inactive promo code");
    }
    if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) {
      await recordFailedAttempt("expired");
      throw new BadRequestException("Promo code has expired");
    }
    if (promo.usageCount >= promo.usageLimit) {
      await recordFailedAttempt("limit_reached");
      throw new BadRequestException("Promo code usage limit reached");
    }
    if (subtotal < Number(promo.minOrder)) {
      throw new BadRequestException(
        `Minimum order of ${promo.minOrder} MWK required`,
      );
    }

    let discount =
      promo.discountType === "percentage"
        ? (subtotal * Number(promo.discountValue)) / 100
        : Number(promo.discountValue);

    if (promo.maxDiscount !== null && promo.maxDiscount !== undefined) {
      discount = Math.min(discount, Number(promo.maxDiscount));
    }
    discount = Math.round(Math.min(discount, subtotal) * 100) / 100;

    return {
      valid: true,
      promotionId: promo.id,
      code: promo.code,
      discount,
      finalSubtotal: Math.round((subtotal - discount) * 100) / 100,
    };
  }

  // ── Loyalty & Referrals ───────────────────────────────────────────────────

  async getOrCreateLoyaltyAccount(tenantId: string, userId: string) {
    const existing = await this.prisma.loyaltyAccount.findFirst({
      where: { tenantId, userId },
      include: { transactions: { orderBy: { createdAt: "desc" }, take: 20 } },
    });
    if (existing) return existing;

    const referralCode = `UMN-${randomBytes(3).toString("hex").toUpperCase()}`;
    return this.prisma.loyaltyAccount.create({
      data: {
        tenantId,
        userId,
        referralCode,
      },
      include: { transactions: true },
    });
  }

  async earnPoints(
    tenantId: string,
    userId: string,
    points: number,
    orderId?: string,
    description = "Order points earned",
  ) {
    if (points <= 0) {
      throw new BadRequestException("Points must be positive");
    }
    const account = await this.getOrCreateLoyaltyAccount(tenantId, userId);
    const nextLifetime = account.lifetimePoints + points;
    const nextTier = this.resolveTier(nextLifetime);

    const updated = await this.prisma.loyaltyAccount.update({
      where: { id: account.id },
      data: {
        pointsBalance: { increment: points },
        lifetimePoints: nextLifetime,
        tier: nextTier,
      },
    });

    await this.prisma.loyaltyTransaction.create({
      data: {
        tenantId,
        accountId: account.id,
        pointsDelta: points,
        type: "earn",
        orderId: orderId ?? null,
        description,
      },
    });

    return updated;
  }

  async redeemPoints(
    tenantId: string,
    userId: string,
    points: number,
    description = "Points redeemed",
  ) {
    const account = await this.getOrCreateLoyaltyAccount(tenantId, userId);
    if (account.pointsBalance < points) {
      throw new BadRequestException(
        `Insufficient loyalty points (balance: ${account.pointsBalance})`,
      );
    }

    const updated = await this.prisma.loyaltyAccount.update({
      where: { id: account.id },
      data: { pointsBalance: { decrement: points } },
    });

    await this.prisma.loyaltyTransaction.create({
      data: {
        tenantId,
        accountId: account.id,
        pointsDelta: -points,
        type: "redeem",
        description,
      },
    });

    return updated;
  }

  async applyReferralCode(
    tenantId: string,
    userId: string,
    referralCode: string,
  ) {
    const account = await this.getOrCreateLoyaltyAccount(tenantId, userId);
    if (account.referredByCode) {
      throw new BadRequestException("Referral code already applied");
    }
    const clean = referralCode.trim().toUpperCase();
    if (account.referralCode === clean) {
      throw new BadRequestException("Cannot apply your own referral code");
    }

    const referrer = await this.prisma.loyaltyAccount.findFirst({
      where: { tenantId, referralCode: clean },
    });
    if (!referrer) {
      throw new NotFoundException("Referral code not found in this tenant");
    }

    await this.prisma.loyaltyAccount.update({
      where: { id: account.id },
      data: { referredByCode: clean },
    });

    const bonus = 100;
    await this.earnPoints(
      tenantId,
      referrer.userId,
      bonus,
      undefined,
      `Referral bonus for inviting user ${userId}`,
    );
    return this.earnPoints(
      tenantId,
      userId,
      bonus,
      undefined,
      `Welcome referral bonus (${clean})`,
    );
  }

  // ── Customer Segmentation ─────────────────────────────────────────────────

  async getCustomerSegments(tenantId: string) {
    const accounts = await this.prisma.loyaltyAccount.findMany({
      where: { tenantId },
    });

    const segments = {
      vip: accounts.filter((a) => a.tier === "gold" || a.tier === "platinum")
        .length,
      silver: accounts.filter((a) => a.tier === "silver").length,
      bronze: accounts.filter((a) => a.tier === "bronze").length,
      referred: accounts.filter((a) => Boolean(a.referredByCode)).length,
      totalLoyaltyMembers: accounts.length,
    };

    return { tenantId, segments };
  }

  // ── Abandoned-Cart Recovery ───────────────────────────────────────────────

  async upsertAbandonedCart(
    tenantId: string,
    userId: string,
    dto: TrackAbandonedCartDto,
  ) {
    const existing = await this.prisma.abandonedCart.findFirst({
      where: { tenantId, userId },
    });

    const itemsJson = dto.items as unknown as Prisma.InputJsonValue;
    return existing
      ? this.prisma.abandonedCart.update({
          where: { id: existing.id },
          data: {
            items: itemsJson,
            subtotal: dto.subtotal,
            currency: dto.currency ?? existing.currency,
            recoveryStatus: "open",
            lastActivityAt: new Date(),
          },
        })
      : this.prisma.abandonedCart.create({
          data: {
            tenantId,
            userId,
            items: itemsJson,
            subtotal: dto.subtotal,
            currency: dto.currency ?? "MWK",
            recoveryStatus: "open",
          },
        });
  }

  async listAbandonedCarts(tenantId: string) {
    return this.prisma.abandonedCart.findMany({
      where: { tenantId },
      orderBy: { lastActivityAt: "desc" },
    });
  }

  async triggerCartRecovery(
    cartId: string,
    tenantId: string,
    actorId?: string,
  ) {
    const cart = await this.prisma.abandonedCart.findUnique({
      where: { id: cartId },
    });
    if (!cart || cart.tenantId !== tenantId) {
      throw new NotFoundException(`Abandoned cart ${cartId} not found`);
    }

    const updated = await this.prisma.abandonedCart.update({
      where: { id: cart.id },
      data: {
        recoveryStatus: "reminded",
        remindedAt: new Date(),
      },
    });

    await this.notificationsService?.enqueueNotification(tenantId, actorId, {
      channel: "push",
      templateKey: "cart.abandoned.reminder",
      recipientId: cart.userId,
      subject: "You left delicious items in your cart!",
      body: `Complete your ${cart.currency} ${cart.subtotal} order before items sell out.`,
      metadata: { cartId: cart.id },
    });

    return updated;
  }

  private resolveTier(lifetimePoints: number): string {
    if (lifetimePoints >= 5000) return "platinum";
    if (lifetimePoints >= 2000) return "gold";
    if (lifetimePoints >= 500) return "silver";
    return "bronze";
  }
}
