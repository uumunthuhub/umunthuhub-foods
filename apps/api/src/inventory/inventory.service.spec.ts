import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InventoryService } from './inventory.service.js';

function makePrisma() {
  return {
    ingredient: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    stockMovement: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    recipeItem: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    ingredientBatch: {
      create: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('InventoryService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: InventoryService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new InventoryService(prisma as never, audit as never);
  });

  it('creates an ingredient with initial stock movement', async () => {
    prisma.ingredient.create.mockResolvedValue({
      id: 'ing-1',
      tenantId: 'tenant-1',
      name: 'Tomatoes',
      unit: 'kg',
      currentStock: 20,
      reorderThreshold: 5,
    });

    const ing = await service.createIngredient('tenant-1', 'staff-1', {
      name: 'Tomatoes',
      unit: 'kg',
      currentStock: 20,
      reorderThreshold: 5,
    });

    expect(ing.currentStock).toBe(20);
    expect(prisma.stockMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'restock', quantityDelta: 20 }),
      }),
    );
  });

  it('filters low-stock ingredients at or below reorderThreshold', async () => {
    prisma.ingredient.findMany.mockResolvedValue([
      { id: 'ing-1', name: 'Tomatoes', currentStock: 4, reorderThreshold: 5 },
      { id: 'ing-2', name: 'Onions', currentStock: 12, reorderThreshold: 5 },
    ]);

    const low = await service.listIngredients('tenant-1', { lowStockOnly: true });
    expect(low).toHaveLength(1);
    expect(low[0].id).toBe('ing-1');
  });

  it('rejects stock adjustments that result in negative stock', async () => {
    prisma.ingredient.findUnique.mockResolvedValue({
      id: 'ing-1',
      tenantId: 'tenant-1',
      name: 'Tomatoes',
      currentStock: 3,
    });

    await expect(
      service.adjustStock('ing-1', 'tenant-1', 'staff-1', {
        quantityDelta: -5,
        type: 'adjustment',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('records wastage and deducts from currentStock', async () => {
    prisma.ingredient.findUnique.mockResolvedValue({
      id: 'ing-1',
      tenantId: 'tenant-1',
      name: 'Tomatoes',
      currentStock: 10,
    });
    prisma.ingredient.update.mockResolvedValue({
      id: 'ing-1',
      currentStock: 7.5,
    });

    const updated = await service.recordWastage('ing-1', 'tenant-1', 'staff-1', {
      quantity: 2.5,
      reason: 'Spoiled',
    });

    expect(updated.currentStock).toBe(7.5);
    expect(prisma.stockMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'wastage',
          quantityDelta: -2.5,
          balanceAfter: 7.5,
        }),
      }),
    );
  });

  it('enforces tenant isolation on findById', async () => {
    prisma.ingredient.findUnique.mockResolvedValue({
      id: 'ing-1',
      tenantId: 'tenant-other',
    });

    await expect(service.findById('ing-1', 'tenant-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('links recipe items and deducts ingredient stock and FEFO batches on order', async () => {
    prisma.ingredient.findUnique.mockResolvedValue({
      id: 'ing-1',
      tenantId: 'tenant-1',
      currentStock: 10,
    });
    prisma.recipeItem.findFirst.mockResolvedValue(null);
    prisma.recipeItem.create.mockResolvedValue({
      id: 'rec-1',
      tenantId: 'tenant-1',
      menuItemId: 'menu-1',
      ingredientId: 'ing-1',
      quantityPerUnit: 0.5,
    });

    const recipe = await service.upsertRecipeItem('tenant-1', 'staff-1', {
      menuItemId: 'menu-1',
      ingredientId: 'ing-1',
      quantityPerUnit: 0.5,
    });
    expect(recipe.quantityPerUnit).toBe(0.5);

    prisma.recipeItem.findMany.mockResolvedValue([
      { id: 'rec-1', ingredientId: 'ing-1', quantityPerUnit: 0.5 },
    ]);
    prisma.ingredientBatch.findMany.mockResolvedValue([
      { id: 'batch-1', remaining: 1 },
      { id: 'batch-2', remaining: 5 },
    ]);

    await service.deductStockForOrder(
      'tenant-1',
      'order-1',
      [{ menuItemId: 'menu-1', quantity: 3 }],
      'cust-1',
    );

    expect(prisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing-1' },
      data: { currentStock: 8.5 },
    });
    expect(prisma.ingredientBatch.update).toHaveBeenCalledWith({
      where: { id: 'batch-1' },
      data: { remaining: 0 },
    });
    expect(prisma.ingredientBatch.update).toHaveBeenCalledWith({
      where: { id: 'batch-2' },
      data: { remaining: 4.5 },
    });
    expect(prisma.stockMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'deduction',
          quantityDelta: -1.5,
          balanceAfter: 8.5,
        }),
      }),
    );
  });
});
