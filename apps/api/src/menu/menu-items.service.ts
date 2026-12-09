import {
  Injectable,
  Inject,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { CreateMenuItemDto } from './dto/create-menu-item.dto.js';
import { UpdateMenuItemDto } from './dto/update-menu-item.dto.js';

export interface MenuItem {
  id: string;
  tenantId: string | null;
  categoryId: string;
  restaurantId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  customizations: any[];
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MenuItemsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async findByRestaurant(restaurantId: string, tenantId?: string): Promise<MenuItem[]> {
    try {
      const items = await this.prisma.menuItem.findMany({
        where: {
          restaurantId,
          isAvailable: true,
          ...(tenantId !== undefined && { tenantId }),
        },
      });

      return items.map(this.mapToItem);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to fetch menu items: ${(error as Error).message}`,
      );
    }
  }

  async findByCategory(categoryId: string, tenantId?: string): Promise<MenuItem[]> {
    try {
      const items = await this.prisma.menuItem.findMany({
        where: {
          categoryId,
          isAvailable: true,
          ...(tenantId !== undefined && { tenantId }),
        },
      });

      return items.map(this.mapToItem);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to fetch menu items: ${(error as Error).message}`,
      );
    }
  }

  async findById(id: string, tenantId?: string): Promise<MenuItem> {
    const item = await this.prisma.menuItem.findUnique({
      where: { id },
    });

    if (!item || (tenantId !== undefined && item.tenantId !== tenantId)) {
      throw new NotFoundException(`Menu item ${id} not found`);
    }

    return this.mapToItem(item);
  }

  async create(dto: CreateMenuItemDto): Promise<MenuItem> {
    try {
      const item = await this.prisma.menuItem.create({
        data: {
          categoryId: dto.categoryId,
          restaurantId: dto.restaurantId,
          tenantId: dto.tenantId ?? null,
          name: dto.name,
          description: dto.description,
          price: dto.price,
          imageUrl: dto.imageUrl,
          isAvailable: dto.isAvailable ?? true,
          customizations: (dto.customizations ?? []) as unknown as Prisma.InputJsonValue,
        },
      });

      return this.mapToItem(item);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to create menu item: ${(error as Error).message}`,
      );
    }
  }

  async update(id: string, dto: UpdateMenuItemDto, tenantId?: string): Promise<MenuItem> {
    // Confirm item belongs to tenant before mutating
    await this.findById(id, tenantId);
    try {
      const item = await this.prisma.menuItem.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.description !== undefined && { description: dto.description }),
          ...(dto.price !== undefined && { price: dto.price }),
          ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
          ...(dto.isAvailable !== undefined && { isAvailable: dto.isAvailable }),
          ...(dto.customizations !== undefined && {
            customizations: dto.customizations as unknown as Prisma.InputJsonValue,
          }),
        },
      });

      return this.mapToItem(item);
    } catch {
      throw new NotFoundException(`Menu item ${id} not found or update failed`);
    }
  }

  async toggleAvailability(id: string, isAvailable: boolean, tenantId?: string): Promise<MenuItem> {
    await this.findById(id, tenantId);
    try {
      const item = await this.prisma.menuItem.update({
        where: { id },
        data: { isAvailable },
      });
      return this.mapToItem(item);
    } catch {
      throw new NotFoundException(`Menu item ${id} not found`);
    }
  }

  async remove(id: string, tenantId?: string): Promise<void> {
    // Confirm item belongs to tenant before deleting
    await this.findById(id, tenantId);
    try {
      await this.prisma.menuItem.delete({
        where: { id },
      });
    } catch {
      throw new NotFoundException(`Menu item ${id} not found or delete failed`);
    }
  }

  private mapToItem(item: {
    id: string;
    tenantId: string | null;
    categoryId: string;
    restaurantId: string;
    name: string;
    description: string | null;
    price: number;
    imageUrl: string | null;
    isAvailable: boolean;
    customizations: any;
    createdAt: Date;
    updatedAt: Date;
  }): MenuItem {
    return {
      id: item.id,
      tenantId: item.tenantId,
      categoryId: item.categoryId,
      restaurantId: item.restaurantId,
      name: item.name,
      description: item.description,
      price: Number(item.price),
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      customizations: item.customizations as any[],
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}
