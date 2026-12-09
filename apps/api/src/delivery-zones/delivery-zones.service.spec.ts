import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DeliveryZonesService } from './delivery-zones.service.js';

function makePrisma() {
  return {
    deliveryZone: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    restaurant: {
      findUnique: vi.fn(),
    },
  };
}

describe('DeliveryZonesService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: DeliveryZonesService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new DeliveryZonesService(prisma as never, audit as never);
  });

  it('creates a tenant-scoped delivery zone and logs audit event', async () => {
    prisma.deliveryZone.create.mockResolvedValue({
      id: 'zone-1',
      tenantId: 'tenant-1',
      branchId: null,
      name: 'Blantyre CBD',
      cities: ['Blantyre', 'Limbe'],
      feeType: 'flat',
      flatFee: 1500,
      baseFee: 0,
      perKmFee: 0,
      minOrder: 3000,
      maxDistanceKm: 10,
      estimatedMinutes: 30,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const zone = await service.create('tenant-1', 'admin-1', {
      name: 'Blantyre CBD',
      cities: ['Blantyre', 'Limbe'],
      feeType: 'flat',
      flatFee: 1500,
      minOrder: 3000,
    });

    expect(zone.id).toBe('zone-1');
    expect(zone.flatFee).toBe(1500);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'delivery_zone.create', tenantId: 'tenant-1' }),
    );
  });

  it('enforces tenant isolation on findById', async () => {
    prisma.deliveryZone.findUnique.mockResolvedValue({
      id: 'zone-1',
      tenantId: 'tenant-other',
    });

    await expect(service.findById('zone-1', 'tenant-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('falls back to restaurant default when no active delivery zones exist', async () => {
    prisma.deliveryZone.findMany.mockResolvedValue([]);
    prisma.restaurant.findUnique.mockResolvedValue({
      id: 'rest-1',
      tenantId: 'tenant-1',
      deliveryFee: 1200,
      minOrder: 2500,
    });

    const result = await service.evaluateServiceability('tenant-1', {
      restaurantId: 'rest-1',
      city: 'Blantyre',
    });

    expect(result.serviceable).toBe(true);
    expect(result.feeSource).toBe('restaurant_default');
    expect(result.deliveryFee).toBe(1200);
    expect(result.minOrder).toBe(2500);
  });

  it('computes distance-based fee when matching zone uses distance pricing', async () => {
    prisma.deliveryZone.findMany.mockResolvedValue([
      {
        id: 'zone-dist',
        tenantId: 'tenant-1',
        branchId: null,
        name: 'Area 47',
        cities: ['Lilongwe'],
        feeType: 'distance',
        flatFee: 0,
        baseFee: 1000,
        perKmFee: 400,
        minOrder: 2000,
        maxDistanceKm: 12,
        estimatedMinutes: 35,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const result = await service.evaluateServiceability('tenant-1', {
      city: 'Lilongwe',
      distanceKm: 5,
      subtotal: 5000,
    });

    expect(result.serviceable).toBe(true);
    expect(result.feeSource).toBe('delivery_zone');
    expect(result.deliveryFee).toBe(3000);
  });

  it('rejects addresses outside zone maxDistanceKm', async () => {
    prisma.deliveryZone.findMany.mockResolvedValue([
      {
        id: 'zone-1',
        tenantId: 'tenant-1',
        branchId: null,
        name: 'Blantyre CBD',
        cities: ['Blantyre'],
        feeType: 'flat',
        flatFee: 1500,
        baseFee: 0,
        perKmFee: 0,
        minOrder: 2000,
        maxDistanceKm: 5,
        estimatedMinutes: 25,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const result = await service.evaluateServiceability('tenant-1', {
      city: 'Blantyre',
      distanceKm: 9,
      subtotal: 5000,
    });

    expect(result.serviceable).toBe(false);
    expect(result.reason).toContain('exceeds maximum zone radius');
  });

  it('rejects unmatched cities when zones specify cities', async () => {
    prisma.deliveryZone.findMany.mockResolvedValue([
      {
        id: 'zone-1',
        tenantId: 'tenant-1',
        branchId: null,
        name: 'Blantyre CBD',
        cities: ['Blantyre'],
        feeType: 'flat',
        flatFee: 1500,
        baseFee: 0,
        perKmFee: 0,
        minOrder: 2000,
        maxDistanceKm: 10,
        estimatedMinutes: 25,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const result = await service.evaluateServiceability('tenant-1', {
      city: 'Mzuzu',
    });

    expect(result.serviceable).toBe(false);
    expect(result.reason).toContain('Mzuzu');
  });
});
