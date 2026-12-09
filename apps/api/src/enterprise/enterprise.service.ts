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
  CompleteStockTransferDto,
  CreateStockTransferDto,
  UpsertBranchMenuOverrideDto,
} from './dto/enterprise.dto.js';

@Injectable()
export class EnterpriseService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  // ── Branch-Specific Menus ─────────────────────────────────────────────────

  async upsertBranchMenuOverride(
    tenantId: string,
    actorId: string | undefined,
    dto: UpsertBranchMenuOverrideDto,
  ) {
    const branch = await this.prisma.branch.findUnique({
      where: { id: dto.branchId },
    });
    if (!branch || branch.tenantId !== tenantId) {
      throw new NotFoundException(`Branch ${dto.branchId} not found`);
    }

    const menuItem = await this.prisma.menuItem.findUnique({
      where: { id: dto.menuItemId },
    });
    if (!menuItem || menuItem.tenantId !== tenantId) {
      throw new NotFoundException(`Menu item ${dto.menuItemId} not found`);
    }

    const existing = await this.prisma.branchMenuOverride.findFirst({
      where: { tenantId, branchId: dto.branchId, menuItemId: dto.menuItemId },
    });

    const override = existing
      ? await this.prisma.branchMenuOverride.update({
          where: { id: existing.id },
          data: {
            isAvailable: dto.isAvailable,
            ...(dto.priceOverride !== undefined && {
              priceOverride: dto.priceOverride,
            }),
          },
        })
      : await this.prisma.branchMenuOverride.create({
          data: {
            tenantId,
            branchId: dto.branchId,
            menuItemId: dto.menuItemId,
            isAvailable: dto.isAvailable,
            priceOverride: dto.priceOverride ?? null,
          },
        });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'enterprise.branch_menu.updated',
      entityType: 'branch_menu_override',
      entityId: override.id,
      metadata: {
        branchId: dto.branchId,
        menuItemId: dto.menuItemId,
        isAvailable: dto.isAvailable,
        priceOverride: dto.priceOverride,
      },
    });

    return override;
  }

  async getBranchMenu(tenantId: string, branchId: string) {
    const branch = await this.prisma.branch.findUnique({
      where: { id: branchId },
    });
    if (!branch || branch.tenantId !== tenantId) {
      throw new NotFoundException(`Branch ${branchId} not found`);
    }

    const [items, overrides] = await Promise.all([
      this.prisma.menuItem.findMany({ where: { tenantId } }),
      this.prisma.branchMenuOverride.findMany({
        where: { tenantId, branchId },
      }),
    ]);

    const overrideMap = new Map(overrides.map((o) => [o.menuItemId, o]));
    return items.map((item) => {
      const ov = overrideMap.get(item.id);
      return {
        ...item,
        effectivePrice:
          ov?.priceOverride !== null && ov?.priceOverride !== undefined
            ? Number(ov.priceOverride)
            : Number(item.price),
        effectiveAvailable: ov ? ov.isAvailable : item.isAvailable,
        hasBranchOverride: Boolean(ov),
      };
    });
  }

  // ── Inter-Branch Stock Transfers ──────────────────────────────────────────

  async createStockTransfer(
    tenantId: string,
    actorId: string | undefined,
    dto: CreateStockTransferDto,
  ) {
    if (dto.fromBranchId === dto.toBranchId) {
      throw new BadRequestException(
        'Source and destination branches must be different',
      );
    }

    const [fromBranch, toBranch, ingredient] = await Promise.all([
      this.prisma.branch.findUnique({ where: { id: dto.fromBranchId } }),
      this.prisma.branch.findUnique({ where: { id: dto.toBranchId } }),
      this.prisma.ingredient.findUnique({ where: { id: dto.ingredientId } }),
    ]);

    if (!fromBranch || fromBranch.tenantId !== tenantId) {
      throw new NotFoundException(`Source branch ${dto.fromBranchId} not found`);
    }
    if (!toBranch || toBranch.tenantId !== tenantId) {
      throw new NotFoundException(`Destination branch ${dto.toBranchId} not found`);
    }
    if (!ingredient || ingredient.tenantId !== tenantId) {
      throw new NotFoundException(`Ingredient ${dto.ingredientId} not found`);
    }

    const transfer = await this.prisma.stockTransfer.create({
      data: {
        tenantId,
        fromBranchId: dto.fromBranchId,
        toBranchId: dto.toBranchId,
        ingredientId: dto.ingredientId,
        quantity: dto.quantity,
        status: 'requested',
        notes: dto.notes ?? null,
        requestedById: actorId ?? null,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'enterprise.stock_transfer.requested',
      entityType: 'stock_transfer',
      entityId: transfer.id,
      metadata: {
        fromBranchId: dto.fromBranchId,
        toBranchId: dto.toBranchId,
        ingredientId: dto.ingredientId,
        quantity: dto.quantity,
      },
    });

    return transfer;
  }

  async completeStockTransfer(
    transferId: string,
    tenantId: string,
    actorId: string | undefined,
    dto: CompleteStockTransferDto,
  ) {
    const transfer = await this.prisma.stockTransfer.findUnique({
      where: { id: transferId },
    });
    if (!transfer || transfer.tenantId !== tenantId) {
      throw new NotFoundException(`Stock transfer ${transferId} not found`);
    }
    if (!['requested', 'in_transit'].includes(transfer.status)) {
      throw new BadRequestException(
        `Cannot complete stock transfer in "${transfer.status}" status`,
      );
    }

    const sourceIng = await this.prisma.ingredient.findUnique({
      where: { id: transfer.ingredientId },
    });
    if (!sourceIng || sourceIng.tenantId !== tenantId) {
      throw new NotFoundException('Source ingredient not found');
    }

    const nextSourceStock =
      Math.round((Number(sourceIng.currentStock) - transfer.quantity) * 1000) /
      1000;
    if (nextSourceStock < 0) {
      throw new BadRequestException(
        `Insufficient stock for transfer (available: ${sourceIng.currentStock})`,
      );
    }

    await this.prisma.ingredient.update({
      where: { id: sourceIng.id },
      data: { currentStock: nextSourceStock },
    });

    await this.prisma.stockMovement.create({
      data: {
        tenantId,
        ingredientId: sourceIng.id,
        type: 'transfer',
        quantityDelta: -transfer.quantity,
        balanceAfter: nextSourceStock,
        reason: `Transfer out to branch ${transfer.toBranchId}`,
        actorId: actorId ?? null,
      },
    });

    // Credit destination branch ingredient if a branch-scoped record exists, else create one
    const destIng = await this.prisma.ingredient.findFirst({
      where: {
        tenantId,
        branchId: transfer.toBranchId,
        name: sourceIng.name,
      },
    });

    if (destIng) {
      const nextDestStock =
        Math.round((Number(destIng.currentStock) + transfer.quantity) * 1000) /
        1000;
      await this.prisma.ingredient.update({
        where: { id: destIng.id },
        data: { currentStock: nextDestStock },
      });
      await this.prisma.stockMovement.create({
        data: {
          tenantId,
          ingredientId: destIng.id,
          type: 'transfer',
          quantityDelta: transfer.quantity,
          balanceAfter: nextDestStock,
          reason: `Transfer in from branch ${transfer.fromBranchId}`,
          actorId: actorId ?? null,
        },
      });
    } else {
      const createdDest = await this.prisma.ingredient.create({
        data: {
          tenantId,
          branchId: transfer.toBranchId,
          name: sourceIng.name,
          sku: sourceIng.sku,
          unit: sourceIng.unit,
          currentStock: transfer.quantity,
          reorderThreshold: sourceIng.reorderThreshold,
          unitCost: sourceIng.unitCost,
          currency: sourceIng.currency,
        },
      });
      await this.prisma.stockMovement.create({
        data: {
          tenantId,
          ingredientId: createdDest.id,
          type: 'transfer',
          quantityDelta: transfer.quantity,
          balanceAfter: transfer.quantity,
          reason: `Transfer in from branch ${transfer.fromBranchId}`,
          actorId: actorId ?? null,
        },
      });
    }

    const completed = await this.prisma.stockTransfer.update({
      where: { id: transfer.id },
      data: {
        status: 'completed',
        completedById: actorId ?? null,
        completedAt: new Date(),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'enterprise.stock_transfer.completed',
      entityType: 'stock_transfer',
      entityId: completed.id,
      metadata: {
        fromBranchId: transfer.fromBranchId,
        toBranchId: transfer.toBranchId,
        quantity: transfer.quantity,
      },
    });

    return completed;
  }

  async listStockTransfers(tenantId: string, status?: string) {
    return this.prisma.stockTransfer.findMany({
      where: { tenantId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Branch Comparison Reports ─────────────────────────────────────────────

  async getBranchComparisonReport(tenantId: string) {
    const [branches, orders, ingredients] = await Promise.all([
      this.prisma.branch.findMany({ where: { tenantId }, orderBy: { name: 'asc' } }),
      this.prisma.order.findMany({ where: { tenantId } }),
      this.prisma.ingredient.findMany({ where: { tenantId, isActive: true } }),
    ]);

    const branchSummaries = branches.map((branch) => {
      const branchOrders = orders.filter((o) => o.branchId === branch.id);
      const completed = branchOrders.filter((o) => o.status === 'delivered');
      const grossRevenue = completed.reduce(
        (sum, o) => sum + Number(o.totalAmount),
        0,
      );
      const branchIngredients = ingredients.filter(
        (i) => i.branchId === branch.id,
      );
      const lowStockCount = branchIngredients.filter(
        (i) => Number(i.currentStock) <= Number(i.reorderThreshold),
      ).length;

      return {
        branchId: branch.id,
        branchName: branch.name,
        city: branch.city,
        isActive: branch.isActive,
        ordersCount: branchOrders.length,
        completedOrdersCount: completed.length,
        grossRevenue: Math.round(grossRevenue * 100) / 100,
        lowStockIngredientsCount: lowStockCount,
      };
    });

    return {
      tenantId,
      branchesCount: branches.length,
      branches: branchSummaries,
    };
  }
}
