import {
  Injectable,
  Inject,
  InternalServerErrorException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateRestaurantDto } from './dto/create-restaurant.dto.js';
import { UpdateRestaurantDto } from './dto/update-restaurant.dto.js';
import { OnboardingDecisionDto } from './dto/onboarding-decision.dto.js';

export interface Restaurant {
  id: string;
  tenantId?: string | null;
  name: string;
  description: string | null;
  logoUrl: string | null;
  address: string | null;
  city?: string | null;
  phone?: string | null;
  cuisine?: string | null;
  ownerId: string | null;
  approvalStatus?: string;
  isActive: boolean;
  isOpen?: boolean;
  minOrder?: number;
  deliveryFee?: number;
  prepTimeAvg?: number;
  createdAt: Date;
}

@Injectable()
export class RestaurantsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async findAll(): Promise<Restaurant[]> {
    try {
      const restaurants = await this.prisma.restaurant.findMany({
        orderBy: { createdAt: 'desc' },
      });

      return restaurants.map(this.mapToRestaurant);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to fetch restaurants: ${(error as Error).message}`,
      );
    }
  }

  async findPublicServiceable(city?: string): Promise<Restaurant[]> {
    try {
      const restaurants = await this.prisma.restaurant.findMany({
        where: {
          isActive: true,
          approvalStatus: 'approved',
          ...(city ? { city } : {}),
        },
        orderBy: { createdAt: 'desc' },
      });

      return restaurants.map(this.mapToRestaurant);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to fetch serviceable restaurants: ${(error as Error).message}`,
      );
    }
  }

  async findByTenant(tenantId: string): Promise<Restaurant[]> {
    const restaurants = await this.prisma.restaurant.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return restaurants.map(this.mapToRestaurant);
  }

  async findById(id: string): Promise<Restaurant> {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
    });

    if (!restaurant) {
      throw new NotFoundException(`Restaurant ${id} not found`);
    }

    return this.mapToRestaurant(restaurant);
  }

  async create(dto: CreateRestaurantDto): Promise<Restaurant> {
    try {
      const restaurant = await this.prisma.restaurant.create({
        data: {
          tenantId: dto.tenantId,
          name: dto.name,
          description: dto.description,
          logoUrl: dto.logoUrl,
          address: dto.address,
          city: dto.city,
          phone: dto.phone,
          cuisine: dto.cuisine,
          ownerId: dto.ownerId,
          isOpen: dto.isOpen ?? true,
          minOrder: dto.minOrder ?? 0,
          deliveryFee: dto.deliveryFee ?? 0,
          prepTimeAvg: dto.prepTimeAvg ?? 25,
          isActive: true,
        },
      });

      return this.mapToRestaurant(restaurant);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to create restaurant: ${(error as Error).message}`,
      );
    }
  }

  async onboard(
    dto: CreateRestaurantDto,
    actorId: string,
  ): Promise<Restaurant> {
    try {
      const restaurant = await this.prisma.restaurant.create({
        data: {
          tenantId: dto.tenantId,
          name: dto.name,
          description: dto.description,
          logoUrl: dto.logoUrl,
          address: dto.address,
          city: dto.city,
          phone: dto.phone,
          cuisine: dto.cuisine,
          ownerId: dto.ownerId ?? actorId,
          approvalStatus: 'pending',
          isActive: false,
          isOpen: false,
          minOrder: dto.minOrder ?? 0,
          deliveryFee: dto.deliveryFee ?? 0,
          prepTimeAvg: dto.prepTimeAvg ?? 25,
        },
      });

      await this.auditService?.log({
        tenantId: restaurant.tenantId,
        actorId,
        action: 'restaurant.onboard',
        entityType: 'restaurant',
        entityId: restaurant.id,
        metadata: { name: restaurant.name, city: restaurant.city },
      });

      return this.mapToRestaurant(restaurant);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to onboard restaurant: ${(error as Error).message}`,
      );
    }
  }

  async updateApprovalStatus(
    id: string,
    dto: OnboardingDecisionDto,
    actorId?: string,
  ): Promise<Restaurant> {
    const isActive =
      dto.isActive !== undefined
        ? dto.isActive
        : dto.approvalStatus === 'approved';

    try {
      const restaurant = await this.prisma.restaurant.update({
        where: { id },
        data: {
          approvalStatus: dto.approvalStatus,
          isActive,
          ...(dto.approvalStatus === 'suspended' ? { isOpen: false } : {}),
        },
      });

      await this.auditService?.log({
        tenantId: restaurant.tenantId,
        actorId: actorId ?? null,
        action: 'restaurant.approval',
        entityType: 'restaurant',
        entityId: restaurant.id,
        metadata: {
          approvalStatus: dto.approvalStatus,
          isActive,
          reason: dto.reason,
        },
      });

      return this.mapToRestaurant(restaurant);
    } catch {
      throw new NotFoundException(`Restaurant ${id} not found`);
    }
  }

  async setServiceability(id: string, isOpen: boolean): Promise<Restaurant> {
    try {
      const restaurant = await this.prisma.restaurant.update({
        where: { id },
        data: { isOpen },
      });

      return this.mapToRestaurant(restaurant);
    } catch {
      throw new NotFoundException(`Restaurant ${id} not found`);
    }
  }

  async update(id: string, dto: UpdateRestaurantDto): Promise<Restaurant> {
    try {
      const restaurant = await this.prisma.restaurant.update({
        where: { id },
        data: {
          ...(dto.tenantId !== undefined && { tenantId: dto.tenantId }),
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.description !== undefined && { description: dto.description }),
          ...(dto.logoUrl !== undefined && { logoUrl: dto.logoUrl }),
          ...(dto.address !== undefined && { address: dto.address }),
          ...(dto.city !== undefined && { city: dto.city }),
          ...(dto.phone !== undefined && { phone: dto.phone }),
          ...(dto.cuisine !== undefined && { cuisine: dto.cuisine }),
          ...(dto.ownerId !== undefined && { ownerId: dto.ownerId }),
          ...(dto.isOpen !== undefined && { isOpen: dto.isOpen }),
          ...(dto.minOrder !== undefined && { minOrder: dto.minOrder }),
          ...(dto.deliveryFee !== undefined && { deliveryFee: dto.deliveryFee }),
          ...(dto.prepTimeAvg !== undefined && { prepTimeAvg: dto.prepTimeAvg }),
        },
      });

      return this.mapToRestaurant(restaurant);
    } catch {
      throw new NotFoundException(`Restaurant ${id} not found or update failed`);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.restaurant.delete({
        where: { id },
      });
    } catch {
      throw new NotFoundException(`Restaurant ${id} not found or delete failed`);
    }
  }

  private mapToRestaurant(restaurant: {
    id: string;
    tenantId?: string | null;
    name: string;
    description: string | null;
    logoUrl: string | null;
    address: string | null;
    city?: string | null;
    phone?: string | null;
    cuisine?: string | null;
    ownerId: string | null;
    approvalStatus?: string;
    isActive: boolean;
    isOpen?: boolean;
    minOrder?: number;
    deliveryFee?: number;
    prepTimeAvg?: number;
    createdAt: Date;
  }): Restaurant {
    return {
      id: restaurant.id,
      ...(restaurant.tenantId !== undefined && { tenantId: restaurant.tenantId }),
      name: restaurant.name,
      description: restaurant.description,
      logoUrl: restaurant.logoUrl,
      address: restaurant.address,
      ...(restaurant.city !== undefined && { city: restaurant.city }),
      ...(restaurant.phone !== undefined && { phone: restaurant.phone }),
      ...(restaurant.cuisine !== undefined && { cuisine: restaurant.cuisine }),
      ownerId: restaurant.ownerId,
      ...(restaurant.approvalStatus !== undefined && {
        approvalStatus: restaurant.approvalStatus,
      }),
      isActive: restaurant.isActive,
      ...(restaurant.isOpen !== undefined && { isOpen: restaurant.isOpen }),
      ...(restaurant.minOrder !== undefined && { minOrder: restaurant.minOrder }),
      ...(restaurant.deliveryFee !== undefined && {
        deliveryFee: restaurant.deliveryFee,
      }),
      ...(restaurant.prepTimeAvg !== undefined && {
        prepTimeAvg: restaurant.prepTimeAvg,
      }),
      createdAt: restaurant.createdAt,
    };
  }
}
