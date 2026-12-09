import { createHash } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { PrismaService } from "../common/prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import type { ForecastQueryDto } from "./dto/intelligence.dto.js";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface RetentionAggregateRow {
  totalCustomers: number;
  activeCustomers: number;
  atRiskCustomers: number;
  churnedCustomers: number;
  repeatCustomers: number;
}

interface DeliveryAggregateRow {
  totalJobs: number;
  completedJobs: number;
  measuredCompletedJobs: number;
  onTimeCompletedJobs: number;
  openJobs: number;
  overdueOpenJobs: number;
  averageDeliveryMinutes: number | null;
  p90DeliveryMinutes: number | null;
  averageAssignmentMinutes: number | null;
  averagePickupMinutes: number | null;
  averageLastMileMinutes: number | null;
}

interface RefundRiskRow {
  customerId: string;
  refundCount: number;
  requestedAmount: number;
  deliveredOrders: number;
  deliveredAmount: number;
}

interface OrderRiskRow {
  customerId: string;
  recentOrders: number;
  weeklyOrders: number;
  weeklyCancellations: number;
}

interface PromoRiskRow {
  customerId: string;
  failedAttempts: number;
  distinctCodes: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class IntelligenceService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional()
    @Inject(AuditService)
    private readonly auditService?: AuditService,
  ) {}

  /**
   * Statistical day-of-week demand & order-volume forecast with explicit
   * confidence indicators and ML-readiness threshold (>= 200 clean orders).
   */
  async forecastOrderDemand(tenantId: string, query: ForecastQueryDto = {}) {
    const horizonDays = query.horizonDays ?? 7;
    const historyDays = query.historyDays ?? 56;
    const since = new Date(Date.now() - historyDays * 24 * 60 * 60 * 1000);

    const [orders, activePromos] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          tenantId,
          status: { not: "cancelled" },
          createdAt: { gte: since },
        },
        select: { createdAt: true, totalAmount: true, currency: true },
      }),
      this.prisma.promotion.findMany({
        where: { tenantId, isActive: true },
      }),
    ]);

    const byDateAndDow = new Map<
      string,
      { dow: number; count: number; revenue: number }
    >();
    for (const order of orders) {
      const d = new Date(order.createdAt);
      const dateKey = d.toISOString().slice(0, 10);
      const entry = byDateAndDow.get(dateKey) ?? {
        dow: d.getUTCDay(),
        count: 0,
        revenue: 0,
      };
      entry.count += 1;
      entry.revenue += Number(order.totalAmount);
      byDateAndDow.set(dateKey, entry);
    }

    const dowBuckets = Array.from({ length: 7 }, () => ({
      daysObserved: 0,
      totalOrders: 0,
      totalRevenue: 0,
    }));
    for (const day of byDateAndDow.values()) {
      dowBuckets[day.dow].daysObserved += 1;
      dowBuckets[day.dow].totalOrders += day.count;
      dowBuckets[day.dow].totalRevenue += day.revenue;
    }

    const globalAvgOrders =
      byDateAndDow.size > 0 ? orders.length / byDateAndDow.size : 0;
    const globalAvgRevenue =
      byDateAndDow.size > 0
        ? orders.reduce((s, o) => s + Number(o.totalAmount), 0) /
          byDateAndDow.size
        : 0;

    const promoUplift = activePromos.length > 0 ? 1.15 : 1.0;

    const forecast = [];
    for (let i = 1; i <= horizonDays; i++) {
      const target = new Date(Date.now() + i * 24 * 60 * 60 * 1000);
      const dow = target.getUTCDay();
      const bucket = dowBuckets[dow];

      const baseOrders =
        bucket.daysObserved > 0
          ? bucket.totalOrders / bucket.daysObserved
          : globalAvgOrders;
      const baseRevenue =
        bucket.daysObserved > 0
          ? bucket.totalRevenue / bucket.daysObserved
          : globalAvgRevenue;

      const predictedOrders = Math.round(baseOrders * promoUplift * 10) / 10;
      const predictedRevenue =
        Math.round(baseRevenue * promoUplift * 100) / 100;

      const confidenceLevel: "high" | "medium" | "low" =
        bucket.daysObserved >= 6
          ? "high"
          : bucket.daysObserved >= 2
            ? "medium"
            : "low";
      const margin =
        confidenceLevel === "high"
          ? 0.15
          : confidenceLevel === "medium"
            ? 0.3
            : 0.5;

      forecast.push({
        date: target.toISOString().slice(0, 10),
        dayOfWeek: DAY_NAMES[dow],
        predictedOrders,
        predictedRevenue,
        confidenceLevel,
        confidenceInterval: {
          lowOrders: Math.max(
            0,
            Math.round(predictedOrders * (1 - margin) * 10) / 10,
          ),
          highOrders: Math.round(predictedOrders * (1 + margin) * 10) / 10,
        },
      });
    }

    return {
      tenantId,
      currency: orders[0]?.currency ?? "MWK",
      modelType: "statistical_day_of_week_baseline",
      historyDays,
      historicalOrdersCount: orders.length,
      mlEligible: orders.length >= 200,
      promoUpliftApplied: promoUplift > 1,
      forecast,
    };
  }

  /**
   * 5.2 Predicts ingredient depletion from historical deduction/wastage burn rates
   * and surfaces manager-reviewable reorder suggestions.
   */
  async predictIngredientShortages(tenantId: string, lookbackDays = 14) {
    const since = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
    const [ingredients, movements] = await Promise.all([
      this.prisma.ingredient.findMany({
        where: { tenantId, isActive: true },
        orderBy: { name: "asc" },
      }),
      this.prisma.stockMovement.findMany({
        where: {
          tenantId,
          type: { in: ["deduction", "wastage"] },
          createdAt: { gte: since },
        },
      }),
    ]);

    const usageByIngredient = new Map<string, number>();
    for (const m of movements) {
      const consumed = Math.abs(Number(m.quantityDelta));
      usageByIngredient.set(
        m.ingredientId,
        (usageByIngredient.get(m.ingredientId) ?? 0) + consumed,
      );
    }

    const predictions = ingredients.map((ing) => {
      const currentStock = Number(ing.currentStock);
      const reorderThreshold = Number(ing.reorderThreshold);
      const consumed = usageByIngredient.get(ing.id) ?? 0;
      const dailyBurnRate = Math.round((consumed / lookbackDays) * 1000) / 1000;
      const daysUntilDepletion =
        dailyBurnRate > 0
          ? Math.round((currentStock / dailyBurnRate) * 10) / 10
          : null;

      const urgency: "critical" | "warning" | "healthy" =
        currentStock <= reorderThreshold ||
        (daysUntilDepletion !== null && daysUntilDepletion <= 2)
          ? "critical"
          : daysUntilDepletion !== null && daysUntilDepletion <= 5
            ? "warning"
            : "healthy";

      const targetCover = Math.max(
        reorderThreshold * 2 - currentStock,
        dailyBurnRate * 7,
      );
      const suggestedReorderQty =
        urgency === "healthy" ? 0 : Math.max(1, Math.ceil(targetCover));

      return {
        ingredientId: ing.id,
        name: ing.name,
        unit: ing.unit,
        currentStock,
        reorderThreshold,
        dailyBurnRate,
        daysUntilDepletion,
        urgency,
        reorderSuggestion:
          suggestedReorderQty > 0
            ? {
                suggestedQuantity: suggestedReorderQty,
                estimatedCost:
                  Math.round(suggestedReorderQty * Number(ing.unitCost) * 100) /
                  100,
                requiresManagerApproval: true,
              }
            : null,
      };
    });

    return {
      tenantId,
      lookbackDays,
      criticalCount: predictions.filter((p) => p.urgency === "critical").length,
      warningCount: predictions.filter((p) => p.urgency === "warning").length,
      predictions,
    };
  }

  /**
   * Summarizes repeat-purchase recency and delivery SLA bottlenecks without
   * returning customer-level or delivery-level records.
   */
  async analyzeRetentionAndDelivery(
    tenantId: string,
    query: {
      deliveryLookbackDays?: number;
      deliverySlaMinutes?: number;
    } = {},
  ) {
    const asOf = new Date();
    const deliveryLookbackDays = query.deliveryLookbackDays ?? 30;
    const deliverySlaMinutes = query.deliverySlaMinutes ?? 60;
    const deliverySince = new Date(
      asOf.getTime() - deliveryLookbackDays * DAY_MS,
    );
    const activeSince = new Date(asOf.getTime() - 30 * DAY_MS);
    const atRiskSince = new Date(asOf.getTime() - 60 * DAY_MS);

    const [retentionRows, deliveryRows] = await Promise.all([
      this.prisma.$queryRaw<RetentionAggregateRow[]>`
        WITH customer_activity AS (
          SELECT
            "customerId",
            COUNT(*) AS order_count,
            MAX("createdAt") AS last_order_at
          FROM "Order"
          WHERE "tenantId" = ${tenantId}
            AND "status" = 'delivered'
          GROUP BY "customerId"
        )
        SELECT
          COUNT(*)::int AS "totalCustomers",
          COUNT(*) FILTER (WHERE last_order_at >= ${activeSince})::int AS "activeCustomers",
          COUNT(*) FILTER (
            WHERE last_order_at < ${activeSince} AND last_order_at >= ${atRiskSince}
          )::int AS "atRiskCustomers",
          COUNT(*) FILTER (WHERE last_order_at < ${atRiskSince})::int AS "churnedCustomers",
          COUNT(*) FILTER (WHERE order_count > 1)::int AS "repeatCustomers"
        FROM customer_activity
      `,
      this.prisma.$queryRaw<DeliveryAggregateRow[]>`
        SELECT
          COUNT(*)::int AS "totalJobs",
          COUNT(*) FILTER (WHERE "status" = 'completed')::int AS "completedJobs",
          COUNT(*) FILTER (
            WHERE "status" = 'completed' AND "completedAt" IS NOT NULL
          )::int AS "measuredCompletedJobs",
          COUNT(*) FILTER (
            WHERE "status" = 'completed'
              AND "completedAt" IS NOT NULL
              AND "completedAt" <= "createdAt" + INTERVAL '1 minute' * ${deliverySlaMinutes}
          )::int AS "onTimeCompletedJobs",
          COUNT(*) FILTER (
            WHERE "status" NOT IN ('completed', 'cancelled', 'declined', 'expired')
          )::int AS "openJobs",
          COUNT(*) FILTER (
            WHERE "status" NOT IN ('completed', 'cancelled', 'declined', 'expired')
              AND "createdAt" < ${asOf} - INTERVAL '1 minute' * ${deliverySlaMinutes}
          )::int AS "overdueOpenJobs",
          ROUND((
            AVG(EXTRACT(EPOCH FROM ("completedAt" - "createdAt")) / 60.0)
            FILTER (
              WHERE "status" = 'completed'
                AND "completedAt" IS NOT NULL
                AND "completedAt" >= "createdAt"
            )
          )::numeric, 1)::float AS "averageDeliveryMinutes",
          percentile_cont(0.9) WITHIN GROUP (
            ORDER BY EXTRACT(EPOCH FROM ("completedAt" - "createdAt")) / 60.0
          ) FILTER (
            WHERE "status" = 'completed'
              AND "completedAt" IS NOT NULL
              AND "completedAt" >= "createdAt"
          ) AS "p90DeliveryMinutes",
          ROUND((
            AVG(EXTRACT(EPOCH FROM ("acceptedAt" - "createdAt")) / 60.0)
            FILTER (
              WHERE "status" = 'completed'
                AND "acceptedAt" IS NOT NULL
                AND "acceptedAt" >= "createdAt"
            )
          )::numeric, 1)::float AS "averageAssignmentMinutes",
          ROUND((
            AVG(EXTRACT(EPOCH FROM ("pickedUpAt" - "acceptedAt")) / 60.0)
            FILTER (
              WHERE "status" = 'completed'
                AND "acceptedAt" IS NOT NULL
                AND "pickedUpAt" IS NOT NULL
                AND "pickedUpAt" >= "acceptedAt"
            )
          )::numeric, 1)::float AS "averagePickupMinutes",
          ROUND((
            AVG(EXTRACT(EPOCH FROM ("completedAt" - "pickedUpAt")) / 60.0)
            FILTER (
              WHERE "status" = 'completed'
                AND "pickedUpAt" IS NOT NULL
                AND "completedAt" IS NOT NULL
                AND "completedAt" >= "pickedUpAt"
            )
          )::numeric, 1)::float AS "averageLastMileMinutes"
        FROM "DeliveryJob"
        WHERE "tenantId" = ${tenantId}
          AND "createdAt" >= ${deliverySince}
      `,
    ]);

    const retention = retentionRows[0] ?? {
      totalCustomers: 0,
      activeCustomers: 0,
      atRiskCustomers: 0,
      churnedCustomers: 0,
      repeatCustomers: 0,
    };
    const delivery = deliveryRows[0] ?? {
      totalJobs: 0,
      completedJobs: 0,
      measuredCompletedJobs: 0,
      onTimeCompletedJobs: 0,
      openJobs: 0,
      overdueOpenJobs: 0,
      averageDeliveryMinutes: null,
      p90DeliveryMinutes: null,
      averageAssignmentMinutes: null,
      averagePickupMinutes: null,
      averageLastMileMinutes: null,
    };
    const bottleneckStages = [
      {
        stage: "assignment" as const,
        averageMinutes: delivery.averageAssignmentMinutes,
      },
      {
        stage: "pickup" as const,
        averageMinutes: delivery.averagePickupMinutes,
      },
      {
        stage: "last_mile" as const,
        averageMinutes: delivery.averageLastMileMinutes,
      },
    ].filter(
      (
        stage,
      ): stage is {
        stage: "assignment" | "pickup" | "last_mile";
        averageMinutes: number;
      } => stage.averageMinutes !== null,
    );
    const bottleneck = bottleneckStages.reduce<
      (typeof bottleneckStages)[number] | null
    >(
      (slowest, stage) =>
        !slowest || stage.averageMinutes > slowest.averageMinutes
          ? stage
          : slowest,
      null,
    );

    return {
      tenantId,
      asOf: asOf.toISOString(),
      retention: {
        inactivityBands: {
          activeWithinDays: 30,
          atRiskAfterDays: 30,
          churnedAfterDays: 60,
        },
        totalCustomers: retention.totalCustomers,
        activeCustomers: retention.activeCustomers,
        atRiskCustomers: retention.atRiskCustomers,
        churnedCustomers: retention.churnedCustomers,
        repeatCustomers: retention.repeatCustomers,
        repeatCustomerRatePercent:
          retention.totalCustomers > 0
            ? Math.round(
                (retention.repeatCustomers / retention.totalCustomers) * 1000,
              ) / 10
            : 0,
        churnRatePercent:
          retention.totalCustomers > 0
            ? Math.round(
                (retention.churnedCustomers / retention.totalCustomers) * 1000,
              ) / 10
            : 0,
      },
      delivery: {
        period: {
          from: deliverySince.toISOString(),
          to: asOf.toISOString(),
          lookbackDays: deliveryLookbackDays,
        },
        slaMinutes: deliverySlaMinutes,
        totalJobs: delivery.totalJobs,
        completedJobs: delivery.completedJobs,
        completedJobsWithoutTimestamps:
          delivery.completedJobs - delivery.measuredCompletedJobs,
        openJobs: delivery.openJobs,
        overdueOpenJobs: delivery.overdueOpenJobs,
        lateCompletedJobs:
          delivery.measuredCompletedJobs - delivery.onTimeCompletedJobs,
        slaCompliancePercent:
          delivery.measuredCompletedJobs > 0
            ? Math.round(
                (delivery.onTimeCompletedJobs /
                  delivery.measuredCompletedJobs) *
                  1000,
              ) / 10
            : null,
        averageDeliveryMinutes: delivery.averageDeliveryMinutes,
        p90DeliveryMinutes: delivery.p90DeliveryMinutes,
        averageStageMinutes: {
          assignment: delivery.averageAssignmentMinutes,
          pickup: delivery.averagePickupMinutes,
          lastMile: delivery.averageLastMileMinutes,
        },
        bottleneck,
      },
    };
  }

  async assessTenantRisk(tenantId: string, lookbackDays = 30) {
    const now = new Date();
    const from = new Date(now.getTime() - lookbackDays * DAY_MS);
    const recentFrom = new Date(now.getTime() - 60 * 60 * 1000);
    const weekFrom = new Date(now.getTime() - 7 * DAY_MS);
    const [refundRows, orderRows, promoRows] = await Promise.all([
      this.prisma.$queryRaw<RefundRiskRow[]>`
        WITH refund_activity AS (
          SELECT
            o."customerId",
            COUNT(r."id")::int AS refund_count,
            SUM(r."amount")::float AS requested_amount
          FROM "Refund" r
          JOIN "PaymentTransaction" t ON t."id" = r."transactionId"
          JOIN "Order" o ON o."id" = t."orderId"
          WHERE r."tenantId" = ${tenantId}
            AND t."tenantId" = ${tenantId}
            AND o."tenantId" = ${tenantId}
            AND r."createdAt" >= ${from}
            AND r."status" NOT IN ('rejected', 'failed')
          GROUP BY o."customerId"
        ),
        delivered_activity AS (
          SELECT
            "customerId",
            COUNT(*)::int AS delivered_orders,
            SUM("totalAmount")::float AS delivered_amount
          FROM "Order"
          WHERE "tenantId" = ${tenantId}
            AND "createdAt" >= ${from}
            AND "status" = 'delivered'
          GROUP BY "customerId"
        )
        SELECT
          refund_activity."customerId" AS "customerId",
          refund_activity.refund_count AS "refundCount",
          refund_activity.requested_amount AS "requestedAmount",
          COALESCE(delivered_activity.delivered_orders, 0)::int AS "deliveredOrders",
          COALESCE(delivered_activity.delivered_amount, 0)::float AS "deliveredAmount"
        FROM refund_activity
        LEFT JOIN delivered_activity
          ON delivered_activity."customerId" = refund_activity."customerId"
        WHERE refund_activity.refund_count >= 3
        ORDER BY refund_activity.refund_count DESC
        LIMIT 100
      `,
      this.prisma.$queryRaw<OrderRiskRow[]>`
        SELECT
          "customerId",
          COUNT(*) FILTER (WHERE "createdAt" >= ${recentFrom})::int AS "recentOrders",
          COUNT(*)::int AS "weeklyOrders",
          COUNT(*) FILTER (WHERE "status" = 'cancelled')::int AS "weeklyCancellations"
        FROM "Order"
        WHERE "tenantId" = ${tenantId}
          AND "createdAt" >= ${weekFrom}
        GROUP BY "customerId"
        HAVING COUNT(*) FILTER (WHERE "createdAt" >= ${recentFrom}) >= 5
          OR COUNT(*) FILTER (WHERE "status" = 'cancelled') >= 3
        ORDER BY COUNT(*) FILTER (WHERE "createdAt" >= ${recentFrom}) DESC
        LIMIT 100
      `,
      this.prisma.$queryRaw<PromoRiskRow[]>`
        SELECT
          "customerId",
          COUNT(*)::int AS "failedAttempts",
          COUNT(DISTINCT "codeHash")::int AS "distinctCodes"
        FROM "PromotionAttempt"
        WHERE "tenantId" = ${tenantId}
          AND "createdAt" >= ${recentFrom}
          AND "outcome" IN ('invalid', 'expired', 'limit_reached')
        GROUP BY "customerId"
        HAVING COUNT(*) >= 5
        ORDER BY COUNT(*) DESC
        LIMIT 100
      `,
    ]);

    const candidates: Array<{
      customerId: string;
      signal: string;
      score: number;
      summary: string;
      evidence: Record<string, number>;
    }> = [];

    for (const row of refundRows) {
      const ratio =
        row.deliveredAmount > 0
          ? Number(row.requestedAmount) / Number(row.deliveredAmount)
          : 0;
      const score = Math.min(
        100,
        (row.refundCount >= 5 ? 75 : 55) + (ratio >= 0.5 ? 20 : 0),
      );
      candidates.push({
        customerId: row.customerId,
        signal: "repeated_refund_requests",
        score,
        summary: "Repeated refund requests warrant a human review.",
        evidence: {
          refundRequests: Number(row.refundCount),
          deliveredOrders: Number(row.deliveredOrders),
          requestedToDeliveredValueRatio: Math.round(ratio * 100) / 100,
        },
      });
    }

    for (const row of orderRows) {
      if (row.recentOrders >= 5) {
        candidates.push({
          customerId: row.customerId,
          signal: "rapid_order_burst",
          score: Math.min(95, 55 + Number(row.recentOrders - 5) * 8),
          summary: "An unusual burst of orders warrants a human review.",
          evidence: {
            ordersInLastHour: Number(row.recentOrders),
            ordersInLastSevenDays: Number(row.weeklyOrders),
            cancelledOrdersInLastSevenDays: Number(row.weeklyCancellations),
          },
        });
      }
      if (row.weeklyOrders >= 6 && row.weeklyCancellations >= 3) {
        candidates.push({
          customerId: row.customerId,
          signal: "repeated_order_cancellations",
          score: Math.min(95, 55 + Number(row.weeklyCancellations - 3) * 10),
          summary:
            "A high recent order-cancellation rate warrants a human review.",
          evidence: {
            ordersInLastSevenDays: Number(row.weeklyOrders),
            cancelledOrdersInLastSevenDays: Number(row.weeklyCancellations),
          },
        });
      }
    }

    for (const row of promoRows) {
      if (row.distinctCodes >= 3) {
        candidates.push({
          customerId: row.customerId,
          signal: "promo_code_probing",
          score: Math.min(95, 60 + Number(row.failedAttempts - 5) * 5),
          summary:
            "Repeated failed attempts across promo codes warrant a human review.",
          evidence: {
            failedAttemptsInLastHour: Number(row.failedAttempts),
            distinctCodesAttempted: Number(row.distinctCodes),
          },
        });
      }
    }

    const dayBucket = now.toISOString().slice(0, 10);
    const cases = [];
    for (const candidate of candidates) {
      const dedupeKey = createHash("sha256")
        .update(
          `${tenantId}:${candidate.signal}:${candidate.customerId}:${dayBucket}`,
        )
        .digest("hex");
      const existing = await this.prisma.riskCase.findFirst({
        where: { dedupeKey, tenantId },
      });
      const riskCase = await this.prisma.riskCase.upsert({
        where: { dedupeKey },
        create: {
          tenantId,
          dedupeKey,
          customerId: candidate.customerId,
          entityType: "customer",
          entityId: candidate.customerId,
          signal: candidate.signal,
          score: candidate.score,
          severity: candidate.score >= 80 ? "high" : "medium",
          summary: candidate.summary,
          evidence: candidate.evidence,
        },
        update: {
          score: candidate.score,
          severity: candidate.score >= 80 ? "high" : "medium",
          summary: candidate.summary,
          evidence: candidate.evidence,
        },
      });
      if (!existing) {
        await this.auditService?.log({
          tenantId,
          action: "risk.case.created",
          entityType: "risk_case",
          entityId: riskCase.id,
          metadata: {
            signal: riskCase.signal,
            score: riskCase.score,
            severity: riskCase.severity,
          },
        });
      }
      cases.push(riskCase);
    }

    return {
      tenantId,
      assessedAt: now.toISOString(),
      lookbackDays,
      scoringNote:
        "Heuristic review-priority score, not a probability or finding of wrongdoing. No automated penalties are applied.",
      detectedCount: cases.length,
      cases,
    };
  }

  listRiskCases(
    tenantId: string,
    filters: { status?: string; limit?: number } = {},
  ) {
    return this.prisma.riskCase.findMany({
      where: { tenantId, ...(filters.status && { status: filters.status }) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: filters.limit ?? 50,
    });
  }

  listMyRiskCases(tenantId: string, customerId: string) {
    return this.prisma.riskCase.findMany({
      where: { tenantId, customerId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 25,
      select: {
        id: true,
        signal: true,
        score: true,
        severity: true,
        status: true,
        summary: true,
        createdAt: true,
        appealStatus: true,
        appealReason: true,
        appealResponse: true,
      },
    });
  }

  async reviewRiskCase(
    caseId: string,
    tenantId: string,
    reviewerId: string,
    decision: "clear" | "escalate",
    note?: string,
  ) {
    const riskCase = await this.prisma.riskCase.findFirst({
      where: { id: caseId, tenantId },
    });
    if (!riskCase) {
      throw new NotFoundException("Risk case not found");
    }
    if (!["open", "appealed"].includes(riskCase.status)) {
      throw new BadRequestException("Risk case has already been resolved");
    }

    const status = decision === "clear" ? "cleared" : "escalated";
    const appealStatus =
      riskCase.appealStatus === "pending"
        ? decision === "clear"
          ? "accepted"
          : "upheld"
        : riskCase.appealStatus;
    const reviewedAt = new Date();
    const result = await this.prisma.riskCase.updateMany({
      where: {
        id: riskCase.id,
        tenantId,
        status: riskCase.status,
        appealStatus: riskCase.appealStatus,
      },
      data: {
        status,
        reviewerId,
        reviewNote: note ?? null,
        reviewedAt,
        appealStatus,
        ...(riskCase.appealStatus === "pending" && {
          appealResponse: note ?? null,
          appealResolvedAt: reviewedAt,
        }),
      },
    });
    if (result.count !== 1) {
      throw new ConflictException(
        "Risk case changed during review; reload and retry",
      );
    }
    const updated = {
      ...riskCase,
      status,
      reviewerId,
      reviewNote: note ?? null,
      reviewedAt,
      appealStatus,
      ...(riskCase.appealStatus === "pending" && {
        appealResponse: note ?? null,
        appealResolvedAt: reviewedAt,
      }),
    };
    await this.auditService?.log({
      tenantId,
      actorId: reviewerId,
      action: `risk.case.${status}`,
      entityType: "risk_case",
      entityId: updated.id,
      metadata: { signal: updated.signal, appealStatus },
    });
    return updated;
  }

  async appealRiskCase(
    caseId: string,
    tenantId: string,
    customerId: string,
    reason: string,
  ) {
    const riskCase = await this.prisma.riskCase.findFirst({
      where: { id: caseId, tenantId, customerId },
    });
    if (!riskCase) {
      throw new NotFoundException("Risk case not found");
    }
    if (!["open", "escalated"].includes(riskCase.status)) {
      throw new BadRequestException("This risk case cannot be appealed");
    }
    if (riskCase.appealStatus === "pending") {
      throw new BadRequestException("An appeal is already pending");
    }

    const appealedAt = new Date();
    const result = await this.prisma.riskCase.updateMany({
      where: {
        id: riskCase.id,
        tenantId,
        customerId,
        status: riskCase.status,
        appealStatus: riskCase.appealStatus,
      },
      data: {
        status: "appealed",
        appealStatus: "pending",
        appealReason: reason,
        appealedAt,
        appealResponse: null,
        appealResolvedAt: null,
      },
    });
    if (result.count !== 1) {
      throw new ConflictException(
        "Risk case changed during appeal; reload and retry",
      );
    }
    const updated = {
      ...riskCase,
      status: "appealed",
      appealStatus: "pending",
      appealReason: reason,
      appealedAt,
      appealResponse: null,
      appealResolvedAt: null,
    };
    await this.auditService?.log({
      tenantId,
      actorId: customerId,
      action: "risk.case.appealed",
      entityType: "risk_case",
      entityId: updated.id,
      metadata: { signal: updated.signal },
    });
    return updated;
  }

  /**
   * Platform Admin BI summary aggregating cross-tenant revenue, commission, growth, and exceptions.
   */
  async getPlatformAdminBiSummary(lookbackDays = 30) {
    const safeLookback = Math.min(365, Math.max(1, Math.floor(lookbackDays)));
    const windowStart = new Date();
    windowStart.setUTCDate(windowStart.getUTCDate() - safeLookback);

    const [
      totalTenants,
      activeTenants,
      newTenantsInPeriod,
      activeSubscriptions,
      pastDueSubscriptions,
      orderStats,
      settlementStats,
      pendingRefunds,
      openRiskCases,
      escalatedRiskCases,
      failedPayments,
      topTenantsRaw,
    ] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.tenant.count({ where: { isActive: true } }),
      this.prisma.tenant.count({ where: { createdAt: { gte: windowStart } } }),
      this.prisma.tenantSubscription.count({
        where: { status: { in: ["active", "trialing"] } },
      }),
      this.prisma.tenantSubscription.count({ where: { status: "past_due" } }),
      this.prisma.order.aggregate({
        where: {
          createdAt: { gte: windowStart },
          status: { not: "cancelled" },
        },
        _count: { _all: true },
        _sum: { totalAmount: true },
      }),
      this.prisma.settlement.aggregate({
        where: { createdAt: { gte: windowStart } },
        _count: { _all: true },
        _sum: {
          grossSales: true,
          commissionAmount: true,
          netSettlement: true,
        },
      }),
      this.prisma.refund.count({ where: { status: "requested" } }),
      this.prisma.riskCase.count({
        where: { status: { in: ["open", "appealed"] } },
      }),
      this.prisma.riskCase.count({ where: { status: "escalated" } }),
      this.prisma.paymentTransaction.count({
        where: { status: "failed", createdAt: { gte: windowStart } },
      }),
      this.prisma.order.groupBy({
        by: ["tenantId"],
        where: {
          createdAt: { gte: windowStart },
          status: { not: "cancelled" },
        },
        _count: { _all: true },
        _sum: { totalAmount: true },
        orderBy: { _sum: { totalAmount: "desc" } },
        take: 5,
      }),
    ]);

    const orderCount = orderStats._count._all;
    const gmvMwk = Number(orderStats._sum.totalAmount ?? 0);
    const avgOrderValueMwk =
      orderCount > 0 ? Number((gmvMwk / orderCount).toFixed(2)) : 0;

    return {
      lookbackDays: safeLookback,
      currency: "MWK",
      growth: {
        totalTenants,
        activeTenants,
        newTenantsInPeriod,
        activeSubscriptions,
      },
      revenue: {
        orderCount,
        gmvMwk,
        avgOrderValueMwk,
        settlementCount: settlementStats._count._all,
        settledGrossMwk: Number(settlementStats._sum.grossSales ?? 0),
        platformCommissionMwk: Number(
          settlementStats._sum.commissionAmount ?? 0,
        ),
        netPayoutsMwk: Number(settlementStats._sum.netSettlement ?? 0),
      },
      exceptions: {
        pendingRefunds,
        openRiskCases,
        escalatedRiskCases,
        failedPayments,
        pastDueSubscriptions,
      },
      topTenants: topTenantsRaw.map((row) => ({
        tenantId: row.tenantId,
        orderCount: row._count._all,
        gmvMwk: Number(row._sum.totalAmount ?? 0),
      })),
    };
  }
}
