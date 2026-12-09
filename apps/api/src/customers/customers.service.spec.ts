import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { CustomersService } from './customers.service.js';

const baseProfile = {
  id: 'profile-1',
  userId: 'user-1',
  preferredLocale: 'en',
  dietaryFlags: [],
  defaultAddressId: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

const baseAddress = {
  id: 'addr-1',
  profileId: 'profile-1',
  label: 'home',
  recipientName: 'John Doe',
  phone: null,
  addressLine1: '14 Kamuzu Road',
  addressLine2: null,
  city: 'Blantyre',
  country: 'MW',
  latitude: null,
  longitude: null,
  isDefault: true,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  profile: { userId: 'user-1' },
};

function makePrisma() {
  return {
    customerProfile: {
      findUnique: vi.fn().mockResolvedValue(baseProfile),
      create: vi.fn().mockResolvedValue(baseProfile),
      update: vi.fn().mockResolvedValue(baseProfile),
      upsert: vi.fn().mockResolvedValue(baseProfile),
    },
    address: {
      findMany: vi.fn().mockResolvedValue([baseAddress]),
      findUnique: vi.fn().mockResolvedValue(baseAddress),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(baseAddress),
      update: vi.fn().mockResolvedValue(baseAddress),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      delete: vi.fn().mockResolvedValue(undefined),
      count: vi.fn().mockResolvedValue(0),
    },
  };
}

describe('CustomersService', () => {
  describe('getOrCreateProfile', () => {
    it('should return existing profile if found', async () => {
      const service = new CustomersService(makePrisma() as never);
      const result = await service.getOrCreateProfile('user-1');

      expect(result.userId).toBe('user-1');
    });

    it('should create profile if not found', async () => {
      const prisma = makePrisma();
      prisma.customerProfile.findUnique = vi.fn().mockResolvedValue(null);

      const service = new CustomersService(prisma as never);
      const result = await service.getOrCreateProfile('user-1');

      expect(prisma.customerProfile.create).toHaveBeenCalled();
      expect(result.userId).toBe('user-1');
    });
  });

  describe('updateProfile', () => {
    it('should upsert profile with new locale', async () => {
      const updatedProfile = { ...baseProfile, preferredLocale: 'fr' };
      const prisma = makePrisma();
      prisma.customerProfile.upsert = vi.fn().mockResolvedValue(updatedProfile);

      const service = new CustomersService(prisma as never);
      const result = await service.updateProfile('user-1', { preferredLocale: 'fr' });

      expect(result.preferredLocale).toBe('fr');
    });
  });

  describe('listAddresses', () => {
    it('should return addresses for user', async () => {
      const service = new CustomersService(makePrisma() as never);
      const result = await service.listAddresses('user-1');

      expect(result).toHaveLength(1);
      expect(result[0].city).toBe('Blantyre');
    });

    it('should return empty array when profile not found', async () => {
      const prisma = makePrisma();
      prisma.customerProfile.findUnique = vi.fn().mockResolvedValue(null);

      const service = new CustomersService(prisma as never);
      const result = await service.listAddresses('user-1');

      expect(result).toHaveLength(0);
    });
  });

  describe('deleteAddress', () => {
    it('should throw ForbiddenException for cross-user address access', async () => {
      const wrongUserAddress = { ...baseAddress, profile: { userId: 'user-99' } };
      const prisma = makePrisma();
      prisma.address.findUnique = vi.fn().mockResolvedValue(wrongUserAddress);

      const service = new CustomersService(prisma as never);
      await expect(service.deleteAddress('user-1', 'addr-1')).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException for missing address', async () => {
      const prisma = makePrisma();
      prisma.address.findUnique = vi.fn().mockResolvedValue(null);

      const service = new CustomersService(prisma as never);
      await expect(service.deleteAddress('user-1', 'addr-99')).rejects.toThrow(NotFoundException);
    });
  });
});

