import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RidersService } from './riders.service.js';

function makePrisma() {
  return {
    riderProfile: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    riderShift: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('RidersService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: RidersService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new RidersService(prisma as never, audit as never);
  });

  it('registers a new rider profile with pending verification', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue(null);
    prisma.riderProfile.create.mockResolvedValue({
      id: 'rider-1',
      userId: 'user-1',
      fullName: 'Chimwemwe Banda',
      phone: '+265999123456',
      vehicleType: 'motorcycle',
      verificationStatus: 'pending',
      availabilityStatus: 'offline',
    });

    const profile = await service.registerOrUpdateProfile('user-1', {
      fullName: 'Chimwemwe Banda',
      phone: '+265999123456',
      vehicleType: 'motorcycle',
    });

    expect(profile.verificationStatus).toBe('pending');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'rider.profile.registered' }),
    );
  });

  it('prevents unapproved rider from going available', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue({
      id: 'rider-1',
      userId: 'user-1',
      verificationStatus: 'pending',
      availabilityStatus: 'offline',
    });

    await expect(
      service.setAvailability('user-1', { availabilityStatus: 'available' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows admin to approve a rider', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue({
      id: 'rider-1',
      verificationStatus: 'pending',
    });
    prisma.riderProfile.update.mockResolvedValue({
      id: 'rider-1',
      verificationStatus: 'approved',
      rejectionReason: null,
    });

    const updated = await service.verifyRider('rider-1', 'admin-1', {
      verificationStatus: 'approved',
    });

    expect(updated.verificationStatus).toBe('approved');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'rider.verification.updated' }),
    );
  });

  it('starts and ends a shift for an approved rider', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue({
      id: 'rider-1',
      userId: 'user-1',
      verificationStatus: 'approved',
    });
    prisma.riderShift.findFirst.mockResolvedValue(null);
    prisma.riderShift.create.mockResolvedValue({
      id: 'shift-1',
      riderId: 'rider-1',
      status: 'active',
    });

    const started = await service.startShift('user-1', { notes: 'Morning' });
    expect(started.status).toBe('active');

    prisma.riderShift.findUnique.mockResolvedValue({
      id: 'shift-1',
      riderId: 'rider-1',
      status: 'active',
    });
    prisma.riderShift.update.mockResolvedValue({
      id: 'shift-1',
      riderId: 'rider-1',
      status: 'completed',
      deliveriesCompleted: 4,
      earningsTotal: 8500,
    });

    const ended = await service.endShift('user-1', 'shift-1', {});
    expect(ended.status).toBe('completed');
    expect(ended.earningsTotal).toBe(8500);
  });

  it('rejects ending another rider shift with NotFoundException', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue({
      id: 'rider-1',
      userId: 'user-1',
      verificationStatus: 'approved',
    });
    prisma.riderShift.findUnique.mockResolvedValue({
      id: 'shift-99',
      riderId: 'rider-other',
      status: 'active',
    });

    await expect(service.endShift('user-1', 'shift-99', {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it('aggregates rider earnings history across shifts', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue({
      id: 'rider-1',
      userId: 'user-1',
    });
    prisma.riderShift.findMany.mockResolvedValue([
      { id: 's1', deliveriesCompleted: 3, earningsTotal: 6000, currency: 'MWK' },
      { id: 's2', deliveriesCompleted: 2, earningsTotal: 4500, currency: 'MWK' },
    ]);

    const earnings = await service.getEarningsHistory('user-1');

    expect(earnings.totalEarnings).toBe(10500);
    expect(earnings.totalDeliveries).toBe(5);
    expect(earnings.shiftsCount).toBe(2);
  });
});
