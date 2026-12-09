import { InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { MenuItemsService } from './menu-items.service.js';
import { CreateMenuItemDto } from './dto/create-menu-item.dto.js';
import { UpdateMenuItemDto } from './dto/update-menu-item.dto.js';

const baseItem = {
  id: 'item-1',
  tenantId: 'tenant-1',
  categoryId: 'cat-1',
  restaurantId: 'rest-1',
  name: 'Cheeseburger',
  description: 'Juicy burger',
  price: 12.99,
  imageUrl: null,
  isAvailable: true,
  customizations: [],
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

function makePrisma(mockData: any[] = [], mockSingle: any = null) {
  return {
    menuItem: {
      findMany: vi.fn().mockResolvedValue(mockData),
      findUnique: vi.fn().mockResolvedValue(mockSingle),
      create: vi.fn().mockResolvedValue(mockSingle),
      update: vi.fn().mockResolvedValue(mockSingle),
      delete: vi.fn().mockResolvedValue(undefined),
    },
  };
}

describe('MenuItemsService', () => {
  describe('findByRestaurant', () => {
    it('should return items for a restaurant', async () => {
      const service = new MenuItemsService(makePrisma([baseItem]) as never);
      const result = await service.findByRestaurant('rest-1');

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Cheeseburger');
    });

    it('should throw InternalServerErrorException on error', async () => {
      const prisma = {
        menuItem: {
          findMany: vi.fn().mockRejectedValue(new Error('Database error')),
        },
      };

      const service = new MenuItemsService(prisma as never);
      await expect(service.findByRestaurant('rest-1')).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('tenant isolation: findByRestaurant should scope to tenantId', async () => {
      const prisma = {
        menuItem: {
          findMany: vi.fn().mockResolvedValue([{ ...baseItem, tenantId: 'tenant-A' }]),
        },
      };
      const service = new MenuItemsService(prisma as never);
      await service.findByRestaurant('rest-1', 'tenant-A');

      expect(prisma.menuItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-A' }) }),
      );
    });
  });

  describe('findByCategory', () => {
    it('should return items for a category', async () => {
      const service = new MenuItemsService(makePrisma([baseItem]) as never);
      const result = await service.findByCategory('cat-1');

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Cheeseburger');
    });
  });

  describe('findById', () => {
    it('should return an item by id', async () => {
      const service = new MenuItemsService(makePrisma([], baseItem) as never);
      const result = await service.findById('item-1');

      expect(result.name).toBe('Cheeseburger');
    });

    it('should throw NotFoundException if not found', async () => {
      const service = new MenuItemsService(makePrisma([], null) as never);
      await expect(service.findById('item-1')).rejects.toThrow(NotFoundException);
    });

    it('tenant isolation: findById should reject cross-tenant access', async () => {
      // Item belongs to tenant-B but we request with tenant-A
      const wrongTenantItem = { ...baseItem, tenantId: 'tenant-B' };
      const service = new MenuItemsService(makePrisma([], wrongTenantItem) as never);
      await expect(service.findById('item-1', 'tenant-A')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new item', async () => {
      const dto: CreateMenuItemDto = {
        categoryId: 'cat-1',
        restaurantId: 'rest-1',
        name: 'Cheeseburger',
        description: 'Juicy burger',
        price: 12.99,
        imageUrl: null,
        isAvailable: true,
        customizations: [],
      };

      const prisma = {
        menuItem: {
          create: vi.fn().mockResolvedValue(baseItem),
        },
      };

      const service = new MenuItemsService(prisma as never);
      const result = await service.create(dto);

      expect(result.name).toBe('Cheeseburger');
    });
  });

  describe('update', () => {
    it('should update an item', async () => {
      const dto: UpdateMenuItemDto = { name: 'Updated Name' };

      const updatedItem = { ...baseItem, name: 'Updated Name' };
      const prisma = {
        menuItem: {
          findUnique: vi.fn().mockResolvedValue(baseItem),
          update: vi.fn().mockResolvedValue(updatedItem),
        },
      };

      const service = new MenuItemsService(prisma as never);
      const result = await service.update('item-1', dto);

      expect(result.name).toBe('Updated Name');
    });

    it('should throw NotFoundException if update fails', async () => {
      const prisma = {
        menuItem: {
          findUnique: vi.fn().mockResolvedValue(null),
          update: vi.fn().mockRejectedValue(new Error('Not found')),
        },
      };

      const service = new MenuItemsService(prisma as never);
      await expect(service.update('item-1', {})).rejects.toThrow(NotFoundException);
    });
  });

  describe('toggleAvailability', () => {
    it('should set isAvailable to false', async () => {
      const unavailableItem = { ...baseItem, isAvailable: false };
      const prisma = {
        menuItem: {
          findUnique: vi.fn().mockResolvedValue(baseItem),
          update: vi.fn().mockResolvedValue(unavailableItem),
        },
      };

      const service = new MenuItemsService(prisma as never);
      const result = await service.toggleAvailability('item-1', false);

      expect(result.isAvailable).toBe(false);
      expect(prisma.menuItem.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { isAvailable: false } }),
      );
    });

    it('tenant isolation: toggleAvailability should reject cross-tenant access', async () => {
      const wrongTenantItem = { ...baseItem, tenantId: 'tenant-B' };
      const prisma = {
        menuItem: {
          findUnique: vi.fn().mockResolvedValue(wrongTenantItem),
        },
      };

      const service = new MenuItemsService(prisma as never);
      await expect(service.toggleAvailability('item-1', false, 'tenant-A')).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete an item', async () => {
      const prisma = {
        menuItem: {
          findUnique: vi.fn().mockResolvedValue(baseItem),
          delete: vi.fn().mockResolvedValue(undefined),
        },
      };

      const service = new MenuItemsService(prisma as never);
      await expect(service.remove('item-1')).resolves.not.toThrow();
    });

    it('should throw NotFoundException if delete fails', async () => {
      const prisma = {
        menuItem: {
          findUnique: vi.fn().mockResolvedValue(null),
          delete: vi.fn().mockRejectedValue(new Error('Not found')),
        },
      };

      const service = new MenuItemsService(prisma as never);
      await expect(service.remove('item-1')).rejects.toThrow(NotFoundException);
    });
  });
});
