import { InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { RestaurantsService } from './restaurants.service.js';

function makePrisma(mockData: any[] = [], mockSingle: any = null) {
  return {
    restaurant: {
      findMany: vi.fn().mockResolvedValue(mockData),
      findUnique: vi.fn().mockResolvedValue(mockSingle),
      create: vi.fn().mockResolvedValue(mockSingle),
      update: vi.fn().mockResolvedValue(mockSingle),
      delete: vi.fn().mockResolvedValue(undefined),
    },
  };
}

describe('RestaurantsService', () => {
  describe('findAll', () => {
    it('should return an array of restaurants', async () => {
      const mockRestaurants = [
        {
          id: '1',
          name: 'Test Restaurant',
          description: 'Test description',
          logoUrl: null,
          address: '123 Test St',
          ownerId: null,
          isActive: true,
          createdAt: new Date('2024-01-01'),
        },
      ];

      const service = new RestaurantsService(makePrisma(mockRestaurants) as never);
      const result = await service.findAll();

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Test Restaurant');
    });

    it('should throw InternalServerErrorException on error', async () => {
      const prisma = {
        restaurant: {
          findMany: vi.fn().mockRejectedValue(new Error('Database error')),
        },
      };

      const service = new RestaurantsService(prisma as never);
      await expect(service.findAll()).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('findById', () => {
    it('should return a single restaurant', async () => {
      const mockRestaurant = {
        id: '1',
        name: 'Test Restaurant',
        description: 'Test description',
        logoUrl: null,
        address: '123 Test St',
        ownerId: null,
        isActive: true,
        createdAt: new Date('2024-01-01'),
      };

      const service = new RestaurantsService(makePrisma([], mockRestaurant) as never);
      const result = await service.findById('1');

      expect(result.id).toBe('1');
      expect(result.name).toBe('Test Restaurant');
    });

    it('should throw NotFoundException if restaurant not found', async () => {
      const service = new RestaurantsService(makePrisma([], null) as never);
      await expect(service.findById('1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new restaurant', async () => {
      const createDto = {
        name: 'New Restaurant',
        description: 'New description',
      };

      const mockCreatedRestaurant = {
        id: '2',
        name: 'New Restaurant',
        description: 'New description',
        logoUrl: null,
        address: null,
        ownerId: null,
        isActive: true,
        createdAt: new Date('2024-01-01'),
      };

      const prisma = {
        restaurant: {
          create: vi.fn().mockResolvedValue(mockCreatedRestaurant),
        },
      };

      const service = new RestaurantsService(prisma as never);
      const result = await service.create(createDto);

      expect(result.name).toBe('New Restaurant');
    });

    it('should throw InternalServerErrorException on creation failure', async () => {
      const prisma = {
        restaurant: {
          create: vi.fn().mockRejectedValue(new Error('Creation failed')),
        },
      };

      const service = new RestaurantsService(prisma as never);
      await expect(service.create({ name: 'New Restaurant' })).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('update', () => {
    it('should update a restaurant', async () => {
      const updateDto = { name: 'Updated Restaurant' };

      const mockUpdatedRestaurant = {
        id: '1',
        name: 'Updated Restaurant',
        description: 'Test description',
        logoUrl: null,
        address: '123 Test St',
        ownerId: null,
        isActive: true,
        createdAt: new Date('2024-01-01'),
      };

      const prisma = {
        restaurant: {
          update: vi.fn().mockResolvedValue(mockUpdatedRestaurant),
        },
      };

      const service = new RestaurantsService(prisma as never);
      const result = await service.update('1', updateDto);

      expect(result.name).toBe('Updated Restaurant');
    });

    it('should throw NotFoundException if restaurant not found for update', async () => {
      const prisma = {
        restaurant: {
          update: vi.fn().mockRejectedValue(new Error('Not found')),
        },
      };

      const service = new RestaurantsService(prisma as never);
      await expect(service.update('1', { name: 'Updated Restaurant' })).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete a restaurant', async () => {
      const prisma = {
        restaurant: {
          delete: vi.fn().mockResolvedValue(undefined),
        },
      };

      const service = new RestaurantsService(prisma as never);
      await expect(service.remove('1')).resolves.not.toThrow();
    });

    it('should throw NotFoundException if restaurant not found for deletion', async () => {
      const prisma = {
        restaurant: {
          delete: vi.fn().mockRejectedValue(new Error('Not found')),
        },
      };

      const service = new RestaurantsService(prisma as never);
      await expect(service.remove('1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('onboarding & serviceability', () => {
    it('onboards a restaurant in pending state with isActive=false', async () => {
      const prisma = {
        restaurant: {
          create: vi.fn().mockResolvedValue({
            id: 'r-new',
            tenantId: 't-1',
            name: 'Zomba Kitchen',
            description: null,
            logoUrl: null,
            address: null,
            ownerId: 'user-1',
            approvalStatus: 'pending',
            isActive: false,
            isOpen: false,
            createdAt: new Date('2026-11-27'),
          }),
        },
      };

      const service = new RestaurantsService(prisma as never);
      const result = await service.onboard(
        { name: 'Zomba Kitchen', tenantId: 't-1' },
        'user-1',
      );

      expect(result.approvalStatus).toBe('pending');
      expect(result.isActive).toBe(false);
    });

    it('approves a restaurant and activates it', async () => {
      const prisma = {
        restaurant: {
          update: vi.fn().mockResolvedValue({
            id: 'r-new',
            name: 'Zomba Kitchen',
            description: null,
            logoUrl: null,
            address: null,
            ownerId: 'user-1',
            approvalStatus: 'approved',
            isActive: true,
            isOpen: true,
            createdAt: new Date('2026-11-27'),
          }),
        },
      };

      const service = new RestaurantsService(prisma as never);
      const result = await service.updateApprovalStatus('r-new', {
        approvalStatus: 'approved',
      });

      expect(result.approvalStatus).toBe('approved');
      expect(result.isActive).toBe(true);
    });

    it('filters public serviceable restaurants by approved and active status', async () => {
      const findMany = vi.fn().mockResolvedValue([]);
      const prisma = { restaurant: { findMany } };

      const service = new RestaurantsService(prisma as never);
      await service.findPublicServiceable('Lilongwe');

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isActive: true,
            approvalStatus: 'approved',
            city: 'Lilongwe',
          },
        }),
      );
    });
  });
});
