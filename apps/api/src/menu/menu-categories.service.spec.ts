import { InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { MenuCategoriesService } from './menu-categories.service.js';
import { CreateMenuCategoryDto } from './dto/create-menu-category.dto.js';
import { UpdateMenuCategoryDto } from './dto/update-menu-category.dto.js';

const baseCategory = {
  id: 'cat-1',
  tenantId: 'tenant-1',
  restaurantId: 'rest-1',
  name: 'Burgers',
  sortOrder: 0,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

function makePrisma(mockData: any[] = [], mockSingle: any = null) {
  return {
    menuCategory: {
      findMany: vi.fn().mockResolvedValue(mockData),
      findUnique: vi.fn().mockResolvedValue(mockSingle),
      create: vi.fn().mockResolvedValue(mockSingle),
      update: vi.fn().mockResolvedValue(mockSingle),
      delete: vi.fn().mockResolvedValue(undefined),
    },
  };
}

describe('MenuCategoriesService', () => {
  describe('findByRestaurant', () => {
    it('should return categories for a restaurant', async () => {
      const service = new MenuCategoriesService(makePrisma([baseCategory]) as never);
      const result = await service.findByRestaurant('rest-1');

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Burgers');
    });

    it('should throw InternalServerErrorException on error', async () => {
      const prisma = {
        menuCategory: {
          findMany: vi.fn().mockRejectedValue(new Error('Database error')),
        },
      };

      const service = new MenuCategoriesService(prisma as never);
      await expect(service.findByRestaurant('rest-1')).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('tenant isolation: findByRestaurant should scope to tenantId', async () => {
      const tenantAData = [{ ...baseCategory, tenantId: 'tenant-A' }];
      const prisma = {
        menuCategory: {
          findMany: vi.fn().mockResolvedValue(tenantAData),
        },
      };
      const service = new MenuCategoriesService(prisma as never);
      await service.findByRestaurant('rest-1', 'tenant-A');

      expect(prisma.menuCategory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-A' }) }),
      );
    });
  });

  describe('findById', () => {
    it('should return a category by id', async () => {
      const service = new MenuCategoriesService(makePrisma([], baseCategory) as never);
      const result = await service.findById('cat-1');

      expect(result.name).toBe('Burgers');
    });

    it('should throw NotFoundException if not found', async () => {
      const service = new MenuCategoriesService(makePrisma([], null) as never);
      await expect(service.findById('cat-1')).rejects.toThrow(NotFoundException);
    });

    it('tenant isolation: findById should reject cross-tenant access', async () => {
      const wrongTenantCat = { ...baseCategory, tenantId: 'tenant-B' };
      const service = new MenuCategoriesService(makePrisma([], wrongTenantCat) as never);
      // Requesting with tenant-A but record belongs to tenant-B
      await expect(service.findById('cat-1', 'tenant-A')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new category', async () => {
      const dto: CreateMenuCategoryDto = {
        restaurantId: 'rest-1',
        name: 'Burgers',
        sortOrder: 0,
      };

      const prisma = {
        menuCategory: {
          create: vi.fn().mockResolvedValue(baseCategory),
        },
      };

      const service = new MenuCategoriesService(prisma as never);
      const result = await service.create(dto);

      expect(result.name).toBe('Burgers');
    });
  });

  describe('update', () => {
    it('should update a category', async () => {
      const dto: UpdateMenuCategoryDto = { name: 'Updated Name' };

      const updatedCategory = { ...baseCategory, name: 'Updated Name' };
      const prisma = {
        menuCategory: {
          findUnique: vi.fn().mockResolvedValue(baseCategory),
          update: vi.fn().mockResolvedValue(updatedCategory),
        },
      };

      const service = new MenuCategoriesService(prisma as never);
      const result = await service.update('cat-1', dto);

      expect(result.name).toBe('Updated Name');
    });

    it('should throw NotFoundException if update fails', async () => {
      const prisma = {
        menuCategory: {
          findUnique: vi.fn().mockResolvedValue(null),
          update: vi.fn().mockRejectedValue(new Error('Not found')),
        },
      };

      const service = new MenuCategoriesService(prisma as never);
      await expect(service.update('cat-1', {})).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete a category', async () => {
      const prisma = {
        menuCategory: {
          findUnique: vi.fn().mockResolvedValue(baseCategory),
          delete: vi.fn().mockResolvedValue(undefined),
        },
      };

      const service = new MenuCategoriesService(prisma as never);
      await expect(service.remove('cat-1')).resolves.not.toThrow();
    });

    it('should throw NotFoundException if delete fails', async () => {
      const prisma = {
        menuCategory: {
          findUnique: vi.fn().mockResolvedValue(null),
          delete: vi.fn().mockRejectedValue(new Error('Not found')),
        },
      };

      const service = new MenuCategoriesService(prisma as never);
      await expect(service.remove('cat-1')).rejects.toThrow(NotFoundException);
    });
  });
});
