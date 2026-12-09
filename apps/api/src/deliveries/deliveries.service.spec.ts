import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { firstValueFrom, take } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DeliveriesService } from './deliveries.service.js';

function makePrisma() {
  return {
    order: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    riderProfile: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    riderShift: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    deliveryJob: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('DeliveriesService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: DeliveriesService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new DeliveriesService(prisma as never, audit as never);
  });

  it('assigns a delivery job to an approved available rider', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      tenantId: 'tenant-1',
      deliveryFee: 1500,
      currency: 'MWK',
      notes: 'Gate 2',
    });
    prisma.riderProfile.findFirst.mockResolvedValue({
      id: 'rider-1',
      verificationStatus: 'approved',
      availabilityStatus: 'available',
    });
    prisma.deliveryJob.create.mockResolvedValue({
      id: 'job-1',
      tenantId: 'tenant-1',
      orderId: 'order-1',
      riderId: 'rider-1',
      status: 'offered',
      payoutAmount: 1500,
    });

    const job = await service.assignJob('tenant-1', 'staff-1', {
      orderId: 'order-1',
    });

    expect(job.status).toBe('offered');
    expect(job.riderId).toBe('rider-1');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'delivery.job.offered' }),
    );
  });

  it('rejects accepting an expired job offer', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue({
      id: 'rider-1',
      userId: 'user-1',
      verificationStatus: 'approved',
    });
    prisma.deliveryJob.findUnique.mockResolvedValue({
      id: 'job-1',
      riderId: 'rider-1',
      status: 'offered',
      offerExpiresAt: new Date(Date.now() - 10_000),
    });

    await expect(service.acceptJob('job-1', 'user-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('completes a job, marks order delivered, and updates rider shift earnings', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue({
      id: 'rider-1',
      userId: 'user-1',
      verificationStatus: 'approved',
    });
    prisma.deliveryJob.findUnique.mockResolvedValue({
      id: 'job-1',
      tenantId: 'tenant-1',
      orderId: 'order-1',
      riderId: 'rider-1',
      status: 'at_dropoff',
      payoutAmount: 1500,
    });
    prisma.deliveryJob.update.mockResolvedValue({
      id: 'job-1',
      orderId: 'order-1',
      status: 'completed',
      lastLatitude: -15.78,
      lastLongitude: 35.0,
    });
    prisma.riderShift.findFirst.mockResolvedValue({ id: 'shift-1' });

    const completed = await service.updateJobStatus('job-1', 'user-1', {
      status: 'completed',
      dropoffPhotoUrl: 'https://cdn.example.com/proof.jpg',
    });

    expect(completed.status).toBe('completed');
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'order-1' },
        data: expect.objectContaining({ status: 'delivered' }),
      }),
    );
    expect(prisma.riderShift.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'shift-1' },
        data: {
          deliveriesCompleted: { increment: 1 },
          earningsTotal: { increment: 1500 },
        },
      }),
    );
  });

  it('emits live location updates on the order tracking stream', async () => {
    prisma.riderProfile.findUnique.mockResolvedValue({
      id: 'rider-1',
      userId: 'user-1',
    });
    prisma.deliveryJob.findUnique.mockResolvedValue({
      id: 'job-1',
      orderId: 'order-1',
      riderId: 'rider-1',
      status: 'picked_up',
    });
    prisma.deliveryJob.update.mockResolvedValue({
      id: 'job-1',
      orderId: 'order-1',
      status: 'picked_up',
      lastLatitude: -15.79,
      lastLongitude: 35.01,
    });

    const streamPromise = firstValueFrom(
      service.streamOrderTracking('order-1').pipe(take(1)),
    );

    await service.updateLocation('job-1', 'user-1', {
      latitude: -15.79,
      longitude: 35.01,
    });

    const event = await streamPromise;
    expect(event.data).toEqual(
      expect.objectContaining({
        type: 'location',
        orderId: 'order-1',
        latitude: -15.79,
        longitude: 35.01,
      }),
    );
  });

  it('enforces tenant isolation on getOrderTracking', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      tenantId: 'tenant-other',
      customerId: 'cust-1',
    });

    await expect(
      service.getOrderTracking('order-1', 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });
});
