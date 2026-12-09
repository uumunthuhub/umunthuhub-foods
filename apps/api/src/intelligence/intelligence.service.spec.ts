import { ConflictException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IntelligenceService } from "./intelligence.service.js";

function makePrisma() {
  return {
    tenant: { count: vi.fn() },
    tenantSubscription: { count: vi.fn() },
    order: { findMany: vi.fn(), aggregate: vi.fn(), groupBy: vi.fn() },
    settlement: { aggregate: vi.fn() },
    refund: { count: vi.fn() },
    paymentTransaction: { count: vi.fn() },
    promotion: { findMany: vi.fn() },
    ingredient: { findMany: vi.fn() },
    stockMovement: { findMany: vi.fn() },
    $queryRaw: vi.fn(),
    riskCase: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
  };
}

describe("IntelligenceService", () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: IntelligenceService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new IntelligenceService(prisma as never, audit as never);
    audit.log.mockReset();
  });

  it("computes statistical day-of-week forecast with confidence and promo uplift", async () => {
    const baseDate = new Date();
    prisma.order.findMany.mockResolvedValue([
      { createdAt: baseDate, totalAmount: 5000, currency: "MWK" },
      { createdAt: baseDate, totalAmount: 7000, currency: "MWK" },
    ]);
    prisma.promotion.findMany.mockResolvedValue([{ id: "p1", isActive: true }]);

    const res = await service.forecastOrderDemand("tenant-1", {
      horizonDays: 7,
      historyDays: 28,
    });

    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: "tenant-1" }),
      }),
    );
    expect(res.modelType).toBe("statistical_day_of_week_baseline");
    expect(res.mlEligible).toBe(false);
    expect(res.promoUpliftApplied).toBe(true);
    expect(res.forecast).toHaveLength(7);
    expect(res.forecast[0].confidenceLevel).toBe("low");
    expect(res.forecast[0].predictedOrders).toBeGreaterThan(0);
  });

  it("predicts ingredient depletion and surfaces manager-reviewable reorder suggestions", async () => {
    prisma.ingredient.findMany.mockResolvedValue([
      {
        id: "ing-1",
        name: "Tomatoes",
        unit: "kg",
        currentStock: 4,
        reorderThreshold: 5,
        unitCost: 1500,
      },
      {
        id: "ing-2",
        name: "Salt",
        unit: "kg",
        currentStock: 50,
        reorderThreshold: 5,
        unitCost: 500,
      },
    ]);
    prisma.stockMovement.findMany.mockResolvedValue([
      { ingredientId: "ing-1", quantityDelta: -28 },
    ]);

    const res = await service.predictIngredientShortages("tenant-1", 14);

    expect(res.criticalCount).toBe(1);
    expect(res.predictions[0].urgency).toBe("critical");
    expect(res.predictions[0].dailyBurnRate).toBe(2);
    expect(res.predictions[0].daysUntilDepletion).toBe(2);
    expect(res.predictions[0].reorderSuggestion?.requiresManagerApproval).toBe(
      true,
    );
    expect(res.predictions[1].urgency).toBe("healthy");
    expect(res.predictions[1].reorderSuggestion).toBeNull();
  });

  it("summarizes tenant retention and delivery bottlenecks from aggregate data", async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([
        {
          totalCustomers: 100,
          activeCustomers: 65,
          atRiskCustomers: 20,
          churnedCustomers: 15,
          repeatCustomers: 40,
        },
      ])
      .mockResolvedValueOnce([
        {
          totalJobs: 50,
          completedJobs: 40,
          measuredCompletedJobs: 38,
          onTimeCompletedJobs: 30,
          openJobs: 8,
          overdueOpenJobs: 3,
          averageDeliveryMinutes: 54.2,
          p90DeliveryMinutes: 81.5,
          averageAssignmentMinutes: 4.5,
          averagePickupMinutes: 22.1,
          averageLastMileMinutes: 27.6,
        },
      ]);

    const result = await service.analyzeRetentionAndDelivery("tenant-1", {
      deliveryLookbackDays: 14,
      deliverySlaMinutes: 45,
    });

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    for (const [query, ...values] of prisma.$queryRaw.mock.calls) {
      expect(query.join(" ")).toContain('"tenantId"');
      expect(values).toContain("tenant-1");
    }
    expect(result.retention).toMatchObject({
      totalCustomers: 100,
      activeCustomers: 65,
      atRiskCustomers: 20,
      churnedCustomers: 15,
      repeatCustomers: 40,
      repeatCustomerRatePercent: 40,
      churnRatePercent: 15,
    });
    expect(result.delivery).toMatchObject({
      slaMinutes: 45,
      totalJobs: 50,
      completedJobs: 40,
      completedJobsWithoutTimestamps: 2,
      overdueOpenJobs: 3,
      lateCompletedJobs: 8,
      slaCompliancePercent: 78.9,
      averageDeliveryMinutes: 54.2,
      p90DeliveryMinutes: 81.5,
      bottleneck: { stage: "last_mile", averageMinutes: 27.6 },
    });
  });

  it("returns zero-safe analytics when the tenant has no customers or delivery jobs", async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const result = await service.analyzeRetentionAndDelivery("tenant-empty");

    expect(result.retention).toMatchObject({
      totalCustomers: 0,
      repeatCustomerRatePercent: 0,
      churnRatePercent: 0,
    });
    expect(result.delivery).toMatchObject({
      totalJobs: 0,
      completedJobs: 0,
      openJobs: 0,
      slaCompliancePercent: null,
      bottleneck: null,
    });
  });

  it("creates tenant-scoped human-review cases from refund, order, and promo signals", async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([
        {
          customerId: "customer-refunds",
          refundCount: 4,
          requestedAmount: 600,
          deliveredOrders: 5,
          deliveredAmount: 1000,
        },
      ])
      .mockResolvedValueOnce([
        {
          customerId: "customer-orders",
          recentOrders: 6,
          weeklyOrders: 8,
          weeklyCancellations: 4,
        },
      ])
      .mockResolvedValueOnce([
        {
          customerId: "customer-promo",
          failedAttempts: 8,
          distinctCodes: 4,
        },
      ]);
    prisma.riskCase.findFirst.mockResolvedValue(null);
    prisma.riskCase.upsert.mockImplementation(async (args) => ({
      id: `case-${args.create.signal}`,
      status: "open",
      ...args.create,
    }));

    const result = await service.assessTenantRisk("tenant-1", 14);

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(3);
    for (const [query, ...values] of prisma.$queryRaw.mock.calls) {
      expect(query.join(" ")).toContain('"tenantId"');
      expect(values).toContain("tenant-1");
    }
    expect(result.detectedCount).toBe(4);
    expect(result.cases.map((riskCase) => riskCase.signal)).toEqual(
      expect.arrayContaining([
        "repeated_refund_requests",
        "rapid_order_burst",
        "repeated_order_cancellations",
        "promo_code_probing",
      ]),
    );
    expect(result.scoringNote).toContain("No automated penalties");
    expect(prisma.riskCase.upsert).toHaveBeenCalledTimes(4);
    expect(audit.log).toHaveBeenCalledTimes(4);
  });

  it("updates existing daily cases without reopening resolved cases or duplicating audit events", async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([
        {
          customerId: "customer-1",
          refundCount: 3,
          requestedAmount: 200,
          deliveredOrders: 2,
          deliveredAmount: 500,
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    prisma.riskCase.findFirst.mockResolvedValue({
      id: "existing",
      status: "cleared",
    });
    prisma.riskCase.upsert.mockResolvedValue({
      id: "existing",
      status: "cleared",
    });

    await service.assessTenantRisk("tenant-1");

    expect(prisma.riskCase.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.not.objectContaining({ status: expect.anything() }),
      }),
    );
    expect(audit.log).not.toHaveBeenCalled();
  });

  it("allows only the owning customer to appeal and audits the appeal", async () => {
    prisma.riskCase.findFirst.mockResolvedValue({
      id: "risk-1",
      tenantId: "tenant-1",
      customerId: "customer-1",
      signal: "rapid_order_burst",
      status: "escalated",
      appealStatus: "none",
    });
    prisma.riskCase.updateMany.mockResolvedValue({ count: 1 });

    await service.appealRiskCase(
      "risk-1",
      "tenant-1",
      "customer-1",
      "These orders were placed by my family members.",
    );

    expect(prisma.riskCase.findFirst).toHaveBeenCalledWith({
      where: { id: "risk-1", tenantId: "tenant-1", customerId: "customer-1" },
    });
    expect(prisma.riskCase.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: "tenant-1",
          customerId: "customer-1",
        }),
        data: expect.objectContaining({
          status: "appealed",
          appealStatus: "pending",
        }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: "risk.case.appealed" }),
    );
  });

  it("lists only the authenticated customer risk cases for their tenant", async () => {
    prisma.riskCase.findMany.mockResolvedValue([
      { id: "risk-1", signal: "promo_code_probing" },
    ]);

    await service.listMyRiskCases("tenant-1", "customer-1");

    expect(prisma.riskCase.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: "tenant-1", customerId: "customer-1" },
        take: 25,
        select: expect.objectContaining({
          appealStatus: true,
        }),
      }),
    );
    expect(prisma.riskCase.findMany.mock.calls[0][0].select).not.toHaveProperty(
      "reviewerId",
    );
  });

  it("requires a staff member to resolve a case and records the human decision", async () => {
    prisma.riskCase.findFirst.mockResolvedValue({
      id: "risk-1",
      tenantId: "tenant-1",
      signal: "repeated_refund_requests",
      status: "open",
      appealStatus: "pending",
    });
    prisma.riskCase.updateMany.mockResolvedValue({ count: 1 });

    await service.reviewRiskCase(
      "risk-1",
      "tenant-1",
      "manager-1",
      "clear",
      "Reviewed receipt and refund evidence.",
    );

    expect(prisma.riskCase.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: "tenant-1",
          status: "open",
        }),
        data: expect.objectContaining({
          status: "cleared",
          reviewerId: "manager-1",
          appealStatus: "accepted",
          appealResponse: "Reviewed receipt and refund evidence.",
        }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: "risk.case.cleared" }),
    );
  });

  it("rejects stale simultaneous risk-case decisions", async () => {
    prisma.riskCase.findFirst.mockResolvedValue({
      id: "risk-1",
      tenantId: "tenant-1",
      status: "open",
      appealStatus: "none",
      signal: "rapid_order_burst",
    });
    prisma.riskCase.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.reviewRiskCase("risk-1", "tenant-1", "manager-1", "clear"),
    ).rejects.toThrow(ConflictException);
    expect(audit.log).not.toHaveBeenCalled();
  });

  it("aggregates platform-wide BI revenue, commission, growth, and exceptions", async () => {
    prisma.tenant.count
      .mockResolvedValueOnce(12)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(3);
    prisma.tenantSubscription.count
      .mockResolvedValueOnce(9)
      .mockResolvedValueOnce(1);
    prisma.order.aggregate.mockResolvedValue({
      _count: { _all: 40 },
      _sum: { totalAmount: 600000 },
    });
    prisma.settlement.aggregate.mockResolvedValue({
      _count: { _all: 4 },
      _sum: {
        grossSales: 500000,
        commissionAmount: 50000,
        netSettlement: 450000,
      },
    });
    prisma.refund.count.mockResolvedValue(2);
    prisma.riskCase.count
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1);
    prisma.paymentTransaction.count.mockResolvedValue(5);
    prisma.order.groupBy.mockResolvedValue([
      { tenantId: "tenant-1", _count: { _all: 25 }, _sum: { totalAmount: 400000 } },
    ]);

    const bi = await service.getPlatformAdminBiSummary(30);

    expect(bi.growth).toEqual({
      totalTenants: 12,
      activeTenants: 10,
      newTenantsInPeriod: 3,
      activeSubscriptions: 9,
    });
    expect(bi.revenue).toEqual({
      orderCount: 40,
      gmvMwk: 600000,
      avgOrderValueMwk: 15000,
      settlementCount: 4,
      settledGrossMwk: 500000,
      platformCommissionMwk: 50000,
      netPayoutsMwk: 450000,
    });
    expect(bi.exceptions).toEqual({
      pendingRefunds: 2,
      openRiskCases: 3,
      escalatedRiskCases: 1,
      failedPayments: 5,
      pastDueSubscriptions: 1,
    });
    expect(bi.topTenants).toEqual([
      { tenantId: "tenant-1", orderCount: 25, gmvMwk: 400000 },
    ]);
  });
});
