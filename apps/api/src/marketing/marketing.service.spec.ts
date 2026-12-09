import { BadRequestException, NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MarketingService } from "./marketing.service.js";

function makePrisma() {
  return {
    promotion: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    promotionAttempt: {
      create: vi.fn(),
    },
    loyaltyAccount: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    loyaltyTransaction: {
      create: vi.fn(),
    },
    abandonedCart: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe("MarketingService", () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: MarketingService;
  const audit = { log: vi.fn() };
  const notifications = { enqueueNotification: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new MarketingService(
      prisma as never,
      audit as never,
      notifications as never,
    );
  });

  it("validates percentage promo codes with maxDiscount cap", async () => {
    prisma.promotion.findFirst.mockResolvedValue({
      id: "promo-1",
      tenantId: "tenant-1",
      code: "SAVE20",
      discountType: "percentage",
      discountValue: 20,
      minOrder: 2000,
      maxDiscount: 1500,
      usageCount: 0,
      usageLimit: 100,
      isActive: true,
      expiresAt: null,
    });

    const result = await service.validatePromoCode(
      "tenant-1",
      "save20",
      10000,
      "customer-1",
    );
    expect(result.discount).toBe(1500);
    expect(result.finalSubtotal).toBe(8500);
    expect(prisma.promotionAttempt.create).not.toHaveBeenCalled();
  });

  it("records invalid promo attempts without storing the submitted code", async () => {
    prisma.promotion.findFirst.mockResolvedValue(null);

    await expect(
      service.validatePromoCode("tenant-1", "guess-me", 10000, "customer-1"),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.promotionAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: "tenant-1",
          customerId: "customer-1",
          promotionId: null,
          outcome: "invalid",
          codeHash: expect.not.stringContaining("GUESS-ME"),
        }),
      }),
    );
  });

  it("earns loyalty points and upgrades tier to gold at 2000+ lifetime points", async () => {
    prisma.loyaltyAccount.findFirst.mockResolvedValue({
      id: "loy-1",
      tenantId: "tenant-1",
      userId: "user-1",
      pointsBalance: 1800,
      lifetimePoints: 1800,
      tier: "silver",
      referralCode: "UMN-AAA111",
    });
    prisma.loyaltyAccount.update.mockResolvedValue({
      id: "loy-1",
      pointsBalance: 2100,
      lifetimePoints: 2100,
      tier: "gold",
    });

    const updated = await service.earnPoints(
      "tenant-1",
      "user-1",
      300,
      "ord-1",
    );
    expect(updated.tier).toBe("gold");
    expect(prisma.loyaltyTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: "earn", pointsDelta: 300 }),
      }),
    );
  });

  it("prevents redeeming more points than available balance", async () => {
    prisma.loyaltyAccount.findFirst.mockResolvedValue({
      id: "loy-1",
      pointsBalance: 100,
      lifetimePoints: 100,
      tier: "bronze",
    });

    await expect(
      service.redeemPoints("tenant-1", "user-1", 250),
    ).rejects.toThrow(BadRequestException);
  });

  it("triggers abandoned-cart recovery notification and marks cart reminded", async () => {
    prisma.abandonedCart.findUnique.mockResolvedValue({
      id: "cart-1",
      tenantId: "tenant-1",
      userId: "user-1",
      subtotal: 4500,
      currency: "MWK",
    });
    prisma.abandonedCart.update.mockResolvedValue({
      id: "cart-1",
      recoveryStatus: "reminded",
    });

    const res = await service.triggerCartRecovery(
      "cart-1",
      "tenant-1",
      "staff-1",
    );
    expect(res.recoveryStatus).toBe("reminded");
    expect(notifications.enqueueNotification).toHaveBeenCalledWith(
      "tenant-1",
      "staff-1",
      expect.objectContaining({
        channel: "push",
        templateKey: "cart.abandoned.reminder",
      }),
    );
  });

  it("enforces tenant isolation on togglePromotion", async () => {
    prisma.promotion.findUnique.mockResolvedValue({
      id: "promo-1",
      tenantId: "tenant-other",
    });

    await expect(
      service.togglePromotion("promo-1", "tenant-1"),
    ).rejects.toThrow(NotFoundException);
  });
});
