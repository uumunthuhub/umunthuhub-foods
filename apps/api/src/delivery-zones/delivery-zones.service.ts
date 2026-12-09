import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  CheckServiceabilityDto,
  CreateDeliveryZoneDto,
  UpdateDeliveryZoneDto,
} from './dto/delivery-zone.dto.js';

export interface DeliveryZoneRecord {
  id: string;
  tenantId: string;
  branchId: string | null;
  name: string;
  cities: string[];
  feeType: 'flat' | 'distance';
  flatFee: number;
  baseFee: number;
  perKmFee: number;
  minOrder: number;
  maxDistanceKm: number;
  estimatedMinutes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceabilityResult {
  serviceable: boolean;
  feeSource: 'delivery_zone' | 'restaurant_default';
  zoneId?: string;
  zoneName?: string;
  deliveryFee: number;
  minOrder: number;
  estimatedMinutes?: number;
  reason?: string;
}

@Injectable()
export class DeliveryZonesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async create(
    tenantId: string,
    actorId: string | undefined,
    dto: CreateDeliveryZoneDto,
  ): Promise<DeliveryZoneRecord> {
    const zone = await this.prisma.deliveryZone.create({
      data: {
        tenantId,
        branchId: dto.branchId ?? null,
        name: dto.name,
        cities: (dto.cities ?? []) as unknown as Prisma.InputJsonValue,
        feeType: dto.feeType ?? 'flat',
        flatFee: dto.flatFee ?? 0,
        baseFee: dto.baseFee ?? 0,
        perKmFee: dto.perKmFee ?? 0,
        minOrder: dto.minOrder ?? 0,
        maxDistanceKm: dto.maxDistanceKm ?? 10,
        estimatedMinutes: dto.estimatedMinutes ?? 30,
        isActive: dto.isActive ?? true,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'delivery_zone.create',
      entityType: 'delivery_zone',
      entityId: zone.id,
      metadata: { name: zone.name, feeType: zone.feeType },
    });

    return this.mapToZone(zone);
  }

  async findAll(tenantId: string): Promise<DeliveryZoneRecord[]> {
    const zones = await this.prisma.deliveryZone.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return zones.map((z) => this.mapToZone(z));
  }

  async findById(id: string, tenantId: string): Promise<DeliveryZoneRecord> {
    const zone = await this.prisma.deliveryZone.findUnique({ where: { id } });
    if (!zone || zone.tenantId !== tenantId) {
      throw new NotFoundException(`Delivery zone ${id} not found`);
    }
    return this.mapToZone(zone);
  }

  async update(
    id: string,
    tenantId: string,
    actorId: string | undefined,
    dto: UpdateDeliveryZoneDto,
  ): Promise<DeliveryZoneRecord> {
    await this.findById(id, tenantId);

    const updated = await this.prisma.deliveryZone.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.branchId !== undefined && { branchId: dto.branchId }),
        ...(dto.cities !== undefined && {
          cities: dto.cities as unknown as Prisma.InputJsonValue,
        }),
        ...(dto.feeType !== undefined && { feeType: dto.feeType }),
        ...(dto.flatFee !== undefined && { flatFee: dto.flatFee }),
        ...(dto.baseFee !== undefined && { baseFee: dto.baseFee }),
        ...(dto.perKmFee !== undefined && { perKmFee: dto.perKmFee }),
        ...(dto.minOrder !== undefined && { minOrder: dto.minOrder }),
        ...(dto.maxDistanceKm !== undefined && {
          maxDistanceKm: dto.maxDistanceKm,
        }),
        ...(dto.estimatedMinutes !== undefined && {
          estimatedMinutes: dto.estimatedMinutes,
        }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'delivery_zone.update',
      entityType: 'delivery_zone',
      entityId: updated.id,
      metadata: { name: updated.name, isActive: updated.isActive },
    });

    return this.mapToZone(updated);
  }

  async remove(
    id: string,
    tenantId: string,
    actorId: string | undefined,
  ): Promise<{ deleted: true; id: string }> {
    const existing = await this.findById(id, tenantId);
    await this.prisma.deliveryZone.delete({ where: { id } });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'delivery_zone.delete',
      entityType: 'delivery_zone',
      entityId: id,
      metadata: { name: existing.name },
    });

    return { deleted: true, id };
  }

  /**
   * Evaluates delivery serviceability and computes the authoritative delivery fee
   * for a tenant using configured active DeliveryZones, falling back to restaurant
   * defaults when no delivery zones are configured.
   */
  async evaluateServiceability(
    tenantId: string,
    dto: CheckServiceabilityDto,
  ): Promise<ServiceabilityResult> {
    const activeZones = await this.prisma.deliveryZone.findMany({
      where: { tenantId, isActive: true },
      orderBy: { createdAt: 'asc' },
    });

    if (activeZones.length === 0) {
      let defaultFee = 0;
      let defaultMinOrder = 0;
      if (dto.restaurantId) {
        const restaurant = await this.prisma.restaurant.findUnique({
          where: { id: dto.restaurantId },
        });
        if (restaurant && restaurant.tenantId === tenantId) {
          defaultFee = Number(restaurant.deliveryFee ?? 0);
          defaultMinOrder = Number(restaurant.minOrder ?? 0);
        }
      }
      return {
        serviceable: true,
        feeSource: 'restaurant_default',
        deliveryFee: defaultFee,
        minOrder: defaultMinOrder,
      };
    }

    const mapped = activeZones.map((z) => this.mapToZone(z));
    const needle = (dto.area ?? dto.city ?? '').trim().toLowerCase();

    const matchedByLocation = needle
      ? mapped.filter(
          (z) =>
            z.name.toLowerCase() === needle ||
            z.cities.some((c) => c.trim().toLowerCase() === needle) ||
            z.cities.length === 0,
        )
      : mapped;

    if (matchedByLocation.length === 0) {
      return {
        serviceable: false,
        feeSource: 'delivery_zone',
        deliveryFee: 0,
        minOrder: 0,
        reason: `Delivery is not available for "${dto.area ?? dto.city}"`,
      };
    }

    const distanceKm = dto.distanceKm;
    const withinDistance =
      distanceKm !== undefined
        ? matchedByLocation.filter((z) => distanceKm <= z.maxDistanceKm)
        : matchedByLocation;

    if (withinDistance.length === 0) {
      return {
        serviceable: false,
        feeSource: 'delivery_zone',
        deliveryFee: 0,
        minOrder: 0,
        reason: `Delivery distance (${distanceKm} km) exceeds maximum zone radius`,
      };
    }

    // Prefer exact city/name match over wildcard (empty cities) zones
    const zone =
      (needle
        ? withinDistance.find(
            (z) =>
              z.name.toLowerCase() === needle ||
              z.cities.some((c) => c.trim().toLowerCase() === needle),
          )
        : undefined) ?? withinDistance[0];

    const deliveryFee =
      zone.feeType === 'distance'
        ? Math.round((zone.baseFee + zone.perKmFee * (distanceKm ?? 0)) * 100) /
          100
        : zone.flatFee;

    if (dto.subtotal !== undefined && dto.subtotal < zone.minOrder) {
      return {
        serviceable: false,
        feeSource: 'delivery_zone',
        zoneId: zone.id,
        zoneName: zone.name,
        deliveryFee,
        minOrder: zone.minOrder,
        estimatedMinutes: zone.estimatedMinutes,
        reason: `Minimum order for ${zone.name} is ${zone.minOrder} MWK`,
      };
    }

    return {
      serviceable: true,
      feeSource: 'delivery_zone',
      zoneId: zone.id,
      zoneName: zone.name,
      deliveryFee,
      minOrder: zone.minOrder,
      estimatedMinutes: zone.estimatedMinutes,
    };
  }

  private mapToZone(raw: {
    id: string;
    tenantId: string;
    branchId: string | null;
    name: string;
    cities: unknown;
    feeType: string;
    flatFee: number;
    baseFee: number;
    perKmFee: number;
    minOrder: number;
    maxDistanceKm: number;
    estimatedMinutes: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): DeliveryZoneRecord {
    return {
      id: raw.id,
      tenantId: raw.tenantId,
      branchId: raw.branchId,
      name: raw.name,
      cities: Array.isArray(raw.cities) ? (raw.cities as string[]) : [],
      feeType: raw.feeType === 'distance' ? 'distance' : 'flat',
      flatFee: Number(raw.flatFee),
      baseFee: Number(raw.baseFee),
      perKmFee: Number(raw.perKmFee),
      minOrder: Number(raw.minOrder),
      maxDistanceKm: Number(raw.maxDistanceKm),
      estimatedMinutes: Number(raw.estimatedMinutes),
      isActive: raw.isActive,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  }
}
