import { NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UsersService } from './users.service.js';
import { UserRole } from '../auth/auth.types.js';

function makePrisma(
  findUniqueResult: { data: object | null; error?: object | null },
  createResult?: { data: object | null; error?: object | null },
) {
  const chain = {
    findUnique: vi.fn()
      .mockResolvedValueOnce(findUniqueResult.data ?? null)
      .mockResolvedValueOnce(createResult?.data ?? null),
    create: vi.fn().mockResolvedValue(createResult?.data ?? null),
    update: vi.fn().mockResolvedValue(findUniqueResult.data ?? null),
    delete: vi.fn().mockResolvedValue(undefined),
  };

  return {
    user: {
      findUnique: vi.fn(() => chain.findUnique()),
      create: vi.fn(() => chain.create()),
      update: vi.fn(() => chain.update()),
      delete: vi.fn(() => chain.delete()),
    },
  };
}

describe('UsersService', () => {
  describe('findById', () => {
    it('returns a mapped user profile when found', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        role: 'customer',
        fullName: 'Test User',
        phone: null,
        avatarUrl: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      };

      const service = new UsersService(makePrisma({ data: mockUser }) as never);
      const profile = await service.findById('user-123');
      expect(profile.id).toBe('user-123');
      expect(profile.role).toBe(UserRole.Customer);
      expect(profile.fullName).toBe('Test User');
    });

    it('throws NotFoundException when user is not found', async () => {
      const service = new UsersService(makePrisma({ data: null }) as never);
      await expect(service.findById('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('upsertFromAuth', () => {
    it('returns existing profile when user already exists', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        role: 'customer',
        fullName: 'Test User',
        phone: null,
        avatarUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const service = new UsersService(makePrisma({ data: mockUser }) as never);
      const profile = await service.upsertFromAuth({ id: 'user-123', email: 'test@example.com' });
      expect(profile.id).toBe('user-123');
    });

    it('creates a new profile when user does not exist', async () => {
      const existingUser = null;
      const createdUser = {
        id: 'new-user',
        email: 'new@example.com',
        role: 'customer',
        fullName: null,
        phone: null,
        avatarUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const prisma = {
        user: {
          findUnique: vi.fn()
            .mockResolvedValueOnce(existingUser)
            .mockResolvedValueOnce(createdUser),
          create: vi.fn().mockResolvedValue(createdUser),
        },
      };

      const service = new UsersService(prisma as never);
      const profile = await service.upsertFromAuth({ id: 'new-user', email: 'new@example.com' });
      expect(profile.id).toBe('new-user');
      expect(profile.role).toBe(UserRole.Customer);
    });

    it('throws InternalServerErrorException when insert fails', async () => {
      const prisma = {
        user: {
          findUnique: vi.fn().mockResolvedValueOnce(null),
          create: vi.fn().mockRejectedValue(new Error('db error')),
        },
      };

      const service = new UsersService(prisma as never);
      await expect(
        service.upsertFromAuth({ id: 'fail-user', email: 'fail@example.com' }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('updateProfile', () => {
    it('returns updated profile', async () => {
      const updatedUser = {
        id: 'user-123',
        email: 'test@example.com',
        role: 'customer',
        fullName: 'New Name',
        phone: null,
        avatarUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const prisma = {
        user: {
          update: vi.fn().mockResolvedValue(updatedUser),
        },
      };

      const service = new UsersService(prisma as never);
      const profile = await service.updateProfile('user-123', { fullName: 'New Name' });
      expect(profile.fullName).toBe('New Name');
    });
  });
});
