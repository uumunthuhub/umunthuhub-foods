import {
  Injectable,
  Inject,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { CreateMenuCategoryDto } from './dto/create-menu-category.dto.js';
import { UpdateMenuCategoryDto } from './dto/update-menu-category.dto.js';

export interface MenuCategory {
  id: string;
  tenantId: string | null;
  restaurantId: string;
  name: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MenuCategoriesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async findByRestaurant(restaurantId: string, tenantId?: string): Promise<MenuCategory[]> {
    try {
      const categories = await this.prisma.menuCategory.findMany({
        where: {
          restaurantId,
          ...(tenantId !== undefined && { tenantId }),
        },
        orderBy: { sortOrder: 'asc' },
      });

      return categories.map(this.mapToCategory);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to fetch menu categories: ${(error as Error).message}`,
      );
    }
  }

  async findById(id: string, tenantId?: string): Promise<MenuCategory> {
    const category = await this.prisma.menuCategory.findUnique({
      where: { id },
    });

    if (!category || (tenantId !== undefined && category.tenantId !== tenantId)) {
      throw new NotFoundException(`Menu category ${id} not found`);
    }

    return this.mapToCategory(category);
  }

  async create(dto: CreateMenuCategoryDto): Promise<MenuCategory> {
    try {
      const category = await this.prisma.menuCategory.create({
        data: {
          restaurantId: dto.restaurantId,
          tenantId: dto.tenantId ?? null,
          name: dto.name,
          sortOrder: dto.sortOrder ?? 0,
        },
      });

      return this.mapToCategory(category);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to create menu category: ${(error as Error).message}`,
      );
    }
  }

  async update(id: string, dto: UpdateMenuCategoryDto, tenantId?: string): Promise<MenuCategory> {
    // Confirm category belongs to tenant before mutating
    await this.findById(id, tenantId);
    try {
      const category = await this.prisma.menuCategory.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        },
      });

      return this.mapToCategory(category);
    } catch {
      throw new NotFoundException(`Menu category ${id} not found or update failed`);
    }
  }

  async remove(id: string, tenantId?: string): Promise<void> {
    // Confirm category belongs to tenant before deleting
    await this.findById(id, tenantId);
    try {
      await this.prisma.menuCategory.delete({
        where: { id },
      });
    } catch {
      throw new NotFoundException(`Menu category ${id} not found or delete failed`);
    }
  }

  private mapToCategory(category: {
    id: string;
    tenantId: string | null;
    restaurantId: string;
    name: string;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }): MenuCategory {
    return {
      id: category.id,
      tenantId: category.tenantId,
      restaurantId: category.restaurantId,
      name: category.name,
      sortOrder: category.sortOrder,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }
}
