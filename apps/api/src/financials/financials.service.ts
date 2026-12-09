import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  CreateSettlementDto,
  FinancialReportQueryDto,
  MarkSettlementPaidDto,
} from './dto/financials.dto.js';

const ESTIMATED_FOOD_COST_RATIO = 0.35;

@Injectable()
export class FinancialsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async getFinancialPnlReport(
    tenantId: string,
    query: FinancialReportQueryDto = {},
  ) {
    const dateFilter =
      query.from || query.to
        ? {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          }
        : undefined;

    const [tenant, orders, deliveryJobs, refunds, purchaseOrders] =
      await Promise.all([
        this.prisma.tenant.findUnique({ where: { id: tenantId } }),
        this.prisma.order.findMany({
          where: {
            tenantId,
            status: 'delivered',
            ...(dateFilter && { createdAt: dateFilter }),
          },
        }),
        this.prisma.deliveryJob.findMany({
          where: {
            tenantId,
            status: 'completed',
            ...(dateFilter && { createdAt: dateFilter }),
          },
        }),
        this.prisma.refund.findMany({
          where: {
            tenantId,
            status: 'succeeded',
            ...(dateFilter && { createdAt: dateFilter }),
          },
        }),
        this.prisma.purchaseOrder.findMany({
          where: {
            tenantId,
            status: { in: ['received', 'partially_received'] },
            ...(dateFilter && { createdAt: dateFilter }),
          },
        }),
      ]);

    const currency = tenant?.currency ?? 'MWK';
    const configuredTaxRate = Number(tenant?.taxRate ?? 0);
    const commissionRate = query.commissionRate ?? 0.1;

    const grossSales = round2(
      orders.reduce((sum, o) => sum + Number(o.totalAmount), 0),
    );
    const recordedTax = round2(
      orders.reduce((sum, o) => sum + Number(o.taxAmount ?? 0), 0),
    );
    const taxCollected =
      recordedTax > 0
        ? recordedTax
        : round2(grossSales * configuredTaxRate);
    const refundsTotal = round2(
      refunds.reduce((sum, r) => sum + Number(r.amount), 0),
    );
    const netSales = round2(grossSales - refundsTotal);
    const platformCommission = round2(netSales * commissionRate);
    const riderPayouts = round2(
      deliveryJobs.reduce((sum, j) => sum + Number(j.payoutAmount), 0),
    );

    const actualCogs = round2(
      purchaseOrders.reduce((sum, po) => sum + Number(po.totalCost), 0),
    );
    const cogsIsEstimated = actualCogs === 0 && grossSales > 0;
    const cogs = cogsIsEstimated
      ? round2(netSales * ESTIMATED_FOOD_COST_RATIO)
      : actualCogs;

    const netRestaurantSettlement = round2(
      netSales - platformCommission - riderPayouts,
    );
    const estimatedNetProfit = round2(netRestaurantSettlement - cogs);

    return {
      tenantId,
      currency,
      period: {
        from: query.from ?? null,
        to: query.to ?? null,
      },
      taxRate: configuredTaxRate,
      commissionRate,
      grossSales,
      refundsTotal,
      netSales,
      taxCollected,
      platformCommission,
      riderPayouts,
      netRestaurantSettlement,
      cogs,
      cogsIsEstimated,
      estimatedNetProfit,
      costDataNote: cogsIsEstimated
        ? 'Estimated COGS (35% food-cost benchmark; no received purchase orders in period)'
        : 'Actual COGS derived from received purchase orders',
    };
  }

  async exportFinancialReportCsv(
    tenantId: string,
    query: FinancialReportQueryDto = {},
  ): Promise<{ filename: string; contentType: string; csv: string }> {
    const pnl = await this.getFinancialPnlReport(tenantId, query);
    const rows: Array<[string, string | number | boolean]> = [
      ['tenantId', pnl.tenantId],
      ['currency', pnl.currency],
      ['periodFrom', pnl.period.from ?? 'all'],
      ['periodTo', pnl.period.to ?? 'all'],
      ['grossSales', pnl.grossSales],
      ['refundsTotal', pnl.refundsTotal],
      ['netSales', pnl.netSales],
      ['taxCollected', pnl.taxCollected],
      ['platformCommission', pnl.platformCommission],
      ['riderPayouts', pnl.riderPayouts],
      ['netRestaurantSettlement', pnl.netRestaurantSettlement],
      ['cogs', pnl.cogs],
      ['cogsIsEstimated', pnl.cogsIsEstimated],
      ['estimatedNetProfit', pnl.estimatedNetProfit],
      ['costDataNote', `"${pnl.costDataNote}"`],
    ];

    const csv = ['metric,value', ...rows.map(([k, v]) => `${k},${v}`)].join(
      '\n',
    );
    return {
      filename: `financial-report-${tenantId}.csv`,
      contentType: 'text/csv',
      csv,
    };
  }

  async createSettlement(
    tenantId: string,
    actorId: string | undefined,
    dto: CreateSettlementDto,
  ) {
    const pnl = await this.getFinancialPnlReport(tenantId, {
      from: dto.periodStart,
      to: dto.periodEnd,
      commissionRate: dto.commissionRate,
    });

    const settlement = await this.prisma.settlement.create({
      data: {
        tenantId,
        periodStart: new Date(dto.periodStart),
        periodEnd: new Date(dto.periodEnd),
        grossSales: pnl.grossSales,
        commissionRate: pnl.commissionRate,
        commissionAmount: pnl.platformCommission,
        riderPayouts: pnl.riderPayouts,
        refundsTotal: pnl.refundsTotal,
        taxCollected: pnl.taxCollected,
        netSettlement: pnl.netRestaurantSettlement,
        currency: pnl.currency,
        status: 'pending',
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'financials.settlement.created',
      entityType: 'settlement',
      entityId: settlement.id,
      metadata: {
        netSettlement: settlement.netSettlement,
        currency: settlement.currency,
      },
    });

    return settlement;
  }

  async listSettlements(tenantId: string) {
    return this.prisma.settlement.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markSettlementPaid(
    id: string,
    tenantId: string,
    actorId: string | undefined,
    dto: MarkSettlementPaidDto,
  ) {
    const settlement = await this.prisma.settlement.findUnique({
      where: { id },
    });
    if (!settlement || settlement.tenantId !== tenantId) {
      throw new NotFoundException(`Settlement ${id} not found`);
    }
    if (settlement.status === 'paid') {
      throw new BadRequestException('Settlement is already marked as paid');
    }

    const updated = await this.prisma.settlement.update({
      where: { id },
      data: {
        status: 'paid',
        paidAt: new Date(),
        reference: dto.reference,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'financials.settlement.paid',
      entityType: 'settlement',
      entityId: updated.id,
      metadata: {
        reference: dto.reference,
        netSettlement: updated.netSettlement,
      },
    });

    return updated;
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
