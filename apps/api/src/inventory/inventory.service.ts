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
  AdjustStockDto,
  CreateIngredientBatchDto,
  CreateIngredientDto,
  RecordWastageDto,
  UpdateIngredientDto,
  UpsertRecipeItemDto,
} from './dto/inventory.dto.js';

@Injectable()
export class InventoryService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async createIngredient(
    tenantId: string,
    actorId: string | undefined,
    dto: CreateIngredientDto,
  ) {
    const initialStock = dto.currentStock ?? 0;
    const ingredient = await this.prisma.ingredient.create({
      data: {
        tenantId,
        branchId: dto.branchId ?? null,
        name: dto.name,
        sku: dto.sku ?? null,
        unit: dto.unit,
        currentStock: initialStock,
        reorderThreshold: dto.reorderThreshold ?? 0,
        unitCost: dto.unitCost ?? 0,
      },
    });

    if (initialStock > 0) {
      await this.prisma.stockMovement.create({
        data: {
          tenantId,
          ingredientId: ingredient.id,
          type: 'restock',
          quantityDelta: initialStock,
          balanceAfter: initialStock,
          reason: 'Initial stock',
          actorId: actorId ?? null,
        },
      });
    }

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'inventory.ingredient.created',
      entityType: 'ingredient',
      entityId: ingredient.id,
      metadata: { name: ingredient.name, unit: ingredient.unit, initialStock },
    });

    return ingredient;
  }

  async listIngredients(
    tenantId: string,
    filters?: { branchId?: string; lowStockOnly?: boolean },
  ) {
    const items = await this.prisma.ingredient.findMany({
      where: {
        tenantId,
        ...(filters?.branchId ? { branchId: filters.branchId } : {}),
      },
      orderBy: { name: 'asc' },
    });

    if (filters?.lowStockOnly) {
      return items.filter(
        (i) => Number(i.currentStock) <= Number(i.reorderThreshold),
      );
    }
    return items;
  }

  async findById(id: string, tenantId: string) {
    const item = await this.prisma.ingredient.findUnique({ where: { id } });
    if (!item || item.tenantId !== tenantId) {
      throw new NotFoundException(`Ingredient ${id} not found`);
    }
    return item;
  }

  async updateIngredient(
    id: string,
    tenantId: string,
    dto: UpdateIngredientDto,
  ) {
    await this.findById(id, tenantId);
    return this.prisma.ingredient.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.sku !== undefined && { sku: dto.sku }),
        ...(dto.unit !== undefined && { unit: dto.unit }),
        ...(dto.reorderThreshold !== undefined && {
          reorderThreshold: dto.reorderThreshold,
        }),
        ...(dto.unitCost !== undefined && { unitCost: dto.unitCost }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async adjustStock(
    id: string,
    tenantId: string,
    actorId: string | undefined,
    dto: AdjustStockDto,
  ) {
    if (dto.quantityDelta === 0) {
      throw new BadRequestException('quantityDelta must be non-zero');
    }

    const existing = await this.findById(id, tenantId);
    const nextBalance =
      Math.round((Number(existing.currentStock) + dto.quantityDelta) * 1000) /
      1000;

    if (nextBalance < 0) {
      throw new BadRequestException(
        `Insufficient stock for ${existing.name} (available: ${existing.currentStock})`,
      );
    }

    const updated = await this.prisma.ingredient.update({
      where: { id },
      data: { currentStock: nextBalance },
    });

    await this.prisma.stockMovement.create({
      data: {
        tenantId,
        ingredientId: id,
        type: dto.type,
        quantityDelta: dto.quantityDelta,
        balanceAfter: nextBalance,
        reason: dto.reason ?? null,
        actorId: actorId ?? null,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'inventory.stock.adjusted',
      entityType: 'ingredient',
      entityId: id,
      metadata: {
        type: dto.type,
        quantityDelta: dto.quantityDelta,
        balanceAfter: nextBalance,
      },
    });

    return updated;
  }

  async recordWastage(
    id: string,
    tenantId: string,
    actorId: string | undefined,
    dto: RecordWastageDto,
  ) {
    const existing = await this.findById(id, tenantId);
    const nextBalance =
      Math.round((Number(existing.currentStock) - dto.quantity) * 1000) / 1000;

    if (nextBalance < 0) {
      throw new BadRequestException(
        `Wastage quantity exceeds current stock (${existing.currentStock})`,
      );
    }

    const updated = await this.prisma.ingredient.update({
      where: { id },
      data: { currentStock: nextBalance },
    });

    await this.prisma.stockMovement.create({
      data: {
        tenantId,
        ingredientId: id,
        type: 'wastage',
        quantityDelta: -dto.quantity,
        balanceAfter: nextBalance,
        reason: dto.reason,
        actorId: actorId ?? null,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'inventory.wastage.recorded',
      entityType: 'ingredient',
      entityId: id,
      metadata: {
        quantity: dto.quantity,
        reason: dto.reason,
        balanceAfter: nextBalance,
      },
    });

    return updated;
  }

  async listMovements(tenantId: string, ingredientId?: string) {
    return this.prisma.stockMovement.findMany({
      where: {
        tenantId,
        ...(ingredientId ? { ingredientId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  // ── Recipes & Automatic Stock Deduction ───────────────────────────────────

  async upsertRecipeItem(
    tenantId: string,
    actorId: string | undefined,
    dto: UpsertRecipeItemDto,
  ) {
    await this.findById(dto.ingredientId, tenantId);
    const modifierName = dto.modifierName ?? null;

    const existing = await this.prisma.recipeItem.findFirst({
      where: {
        tenantId,
        menuItemId: dto.menuItemId,
        ingredientId: dto.ingredientId,
        modifierName,
      },
    });

    const recipe = existing
      ? await this.prisma.recipeItem.update({
          where: { id: existing.id },
          data: { quantityPerUnit: dto.quantityPerUnit },
        })
      : await this.prisma.recipeItem.create({
          data: {
            tenantId,
            menuItemId: dto.menuItemId,
            ingredientId: dto.ingredientId,
            quantityPerUnit: dto.quantityPerUnit,
            modifierName,
          },
        });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'inventory.recipe.upserted',
      entityType: 'recipe_item',
      entityId: recipe.id,
      metadata: {
        menuItemId: dto.menuItemId,
        ingredientId: dto.ingredientId,
        quantityPerUnit: dto.quantityPerUnit,
      },
    });

    return recipe;
  }

  async listRecipeForMenuItem(menuItemId: string, tenantId: string) {
    return this.prisma.recipeItem.findMany({
      where: { menuItemId, tenantId },
      include: { ingredient: true },
    });
  }

  async deleteRecipeItem(id: string, tenantId: string) {
    const existing = await this.prisma.recipeItem.findUnique({ where: { id } });
    if (!existing || existing.tenantId !== tenantId) {
      throw new NotFoundException(`Recipe item ${id} not found`);
    }
    await this.prisma.recipeItem.delete({ where: { id } });
    return { deleted: true, id };
  }

  async addBatch(
    tenantId: string,
    actorId: string | undefined,
    dto: CreateIngredientBatchDto,
  ) {
    const ingredient = await this.findById(dto.ingredientId, tenantId);
    const batch = await this.prisma.ingredientBatch.create({
      data: {
        tenantId,
        ingredientId: dto.ingredientId,
        batchCode: dto.batchCode,
        quantity: dto.quantity,
        remaining: dto.quantity,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });

    const nextBalance =
      Math.round((Number(ingredient.currentStock) + dto.quantity) * 1000) / 1000;
    await this.prisma.ingredient.update({
      where: { id: ingredient.id },
      data: { currentStock: nextBalance },
    });

    await this.prisma.stockMovement.create({
      data: {
        tenantId,
        ingredientId: ingredient.id,
        type: 'restock',
        quantityDelta: dto.quantity,
        balanceAfter: nextBalance,
        reason: `Batch ${dto.batchCode} received`,
        actorId: actorId ?? null,
      },
    });

    return batch;
  }

  async listExpiringBatches(tenantId: string, withinDays = 7) {
    const cutoff = new Date(Date.now() + withinDays * 24 * 60 * 60 * 1000);
    return this.prisma.ingredientBatch.findMany({
      where: {
        tenantId,
        remaining: { gt: 0 },
        expiresAt: { lte: cutoff },
      },
      include: { ingredient: true },
      orderBy: { expiresAt: 'asc' },
    });
  }

  /**
   * Automatically deducts ingredient stock (and FEFO batches) for ordered items.
   */
  async deductStockForOrder(
    tenantId: string,
    orderId: string,
    items: Array<{ menuItemId: string; quantity: number }>,
    actorId?: string,
  ): Promise<void> {
    for (const item of items) {
      const recipes = await this.prisma.recipeItem.findMany({
        where: { tenantId, menuItemId: item.menuItemId },
      });

      for (const recipe of recipes) {
        const deductQty =
          Math.round(Number(recipe.quantityPerUnit) * item.quantity * 1000) /
          1000;
        if (deductQty <= 0) continue;

        const ingredient = await this.prisma.ingredient.findUnique({
          where: { id: recipe.ingredientId },
        });
        if (!ingredient || ingredient.tenantId !== tenantId) continue;

        const nextBalance = Math.max(
          0,
          Math.round((Number(ingredient.currentStock) - deductQty) * 1000) / 1000,
        );

        await this.prisma.ingredient.update({
          where: { id: ingredient.id },
          data: { currentStock: nextBalance },
        });

        // FEFO batch deduction
        let remainingToDeduct = deductQty;
        const batches = await this.prisma.ingredientBatch.findMany({
          where: { tenantId, ingredientId: ingredient.id, remaining: { gt: 0 } },
          orderBy: { expiresAt: 'asc' },
        });
        for (const batch of batches) {
          if (remainingToDeduct <= 0) break;
          const take = Math.min(Number(batch.remaining), remainingToDeduct);
          await this.prisma.ingredientBatch.update({
            where: { id: batch.id },
            data: {
              remaining: Math.round((Number(batch.remaining) - take) * 1000) / 1000,
            },
          });
          remainingToDeduct =
            Math.round((remainingToDeduct - take) * 1000) / 1000;
        }

        await this.prisma.stockMovement.create({
          data: {
            tenantId,
            ingredientId: ingredient.id,
            type: 'deduction',
            quantityDelta: -deductQty,
            balanceAfter: nextBalance,
            reason: `Order ${orderId}`,
            actorId: actorId ?? null,
          },
        });
      }
    }
  }
}
