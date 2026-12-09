import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiProperty,
} from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { Public } from '../auth/decorators/public.decorator.js';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { MenuCategoriesService } from './menu-categories.service.js';
import { MenuItemsService } from './menu-items.service.js';
import { CreateMenuCategoryDto } from './dto/create-menu-category.dto.js';
import { UpdateMenuCategoryDto } from './dto/update-menu-category.dto.js';
import { CreateMenuItemDto } from './dto/create-menu-item.dto.js';
import { UpdateMenuItemDto } from './dto/update-menu-item.dto.js';

class SetAvailabilityDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isAvailable!: boolean;
}

@ApiTags('menu')
@Controller('restaurants')
export class MenuController {
  constructor(
    @Inject(MenuCategoriesService) private readonly categoriesService: MenuCategoriesService,
    @Inject(MenuItemsService) private readonly itemsService: MenuItemsService,
    @Inject(TenantContextService) private readonly tenantCtx: TenantContextService,
  ) {}

  @Public()
  @Get(':restaurantId/menu')
  @ApiOperation({ summary: 'Get full menu for a restaurant (public)' })
  @ApiResponse({ status: 200, description: 'Returns menu with categories and items' })
  @ApiParam({ name: 'restaurantId', description: 'Restaurant UUID' })
  async getMenu(@Param('restaurantId') restaurantId: string) {
    const categories = await this.categoriesService.findByRestaurant(restaurantId);
    const items = await this.itemsService.findByRestaurant(restaurantId);

    // Group items by category
    const menu = categories.map((category) => ({
      ...category,
      items: items.filter((item) => item.categoryId === category.id),
    }));

    return menu;
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post(':restaurantId/menu/categories')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create menu category' })
  @ApiResponse({ status: 201, description: 'Category created successfully' })
  @ApiParam({ name: 'restaurantId', description: 'Restaurant UUID' })
  createCategory(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateMenuCategoryDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId() ?? undefined;
    return this.categoriesService.create({ ...dto, restaurantId, tenantId });
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post(':restaurantId/menu/items')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create menu item' })
  @ApiResponse({ status: 201, description: 'Item created successfully' })
  @ApiParam({ name: 'restaurantId', description: 'Restaurant UUID' })
  createItem(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateMenuItemDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId() ?? undefined;
    return this.itemsService.create({ ...dto, restaurantId, tenantId });
  }

  @RequirePermissions(Permission.MenuWrite)
  @Patch('menu/categories/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update menu category' })
  @ApiResponse({ status: 200, description: 'Category updated successfully' })
  @ApiResponse({ status: 404, description: 'Category not found' })
  @ApiParam({ name: 'id', description: 'Category UUID' })
  updateCategory(@Param('id') id: string, @Body() dto: UpdateMenuCategoryDto) {
    const tenantId = this.tenantCtx.getTenantId() ?? undefined;
    return this.categoriesService.update(id, dto, tenantId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Patch('menu/items/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update menu item' })
  @ApiResponse({ status: 200, description: 'Item updated successfully' })
  @ApiResponse({ status: 404, description: 'Item not found' })
  @ApiParam({ name: 'id', description: 'Item UUID' })
  updateItem(@Param('id') id: string, @Body() dto: UpdateMenuItemDto) {
    const tenantId = this.tenantCtx.getTenantId() ?? undefined;
    return this.itemsService.update(id, dto, tenantId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Patch('menu/items/:id/availability')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Toggle menu item availability' })
  @ApiResponse({ status: 200, description: 'Availability updated' })
  @ApiResponse({ status: 404, description: 'Item not found' })
  @ApiParam({ name: 'id', description: 'Item UUID' })
  setAvailability(@Param('id') id: string, @Body() dto: SetAvailabilityDto) {
    const tenantId = this.tenantCtx.getTenantId() ?? undefined;
    return this.itemsService.toggleAvailability(id, dto.isAvailable, tenantId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Delete('menu/categories/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete menu category' })
  @ApiResponse({ status: 200, description: 'Category deleted successfully' })
  @ApiResponse({ status: 404, description: 'Category not found' })
  @ApiParam({ name: 'id', description: 'Category UUID' })
  deleteCategory(@Param('id') id: string) {
    const tenantId = this.tenantCtx.getTenantId() ?? undefined;
    return this.categoriesService.remove(id, tenantId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Delete('menu/items/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete menu item' })
  @ApiResponse({ status: 200, description: 'Item deleted successfully' })
  @ApiResponse({ status: 404, description: 'Item not found' })
  @ApiParam({ name: 'id', description: 'Item UUID' })
  deleteItem(@Param('id') id: string) {
    const tenantId = this.tenantCtx.getTenantId() ?? undefined;
    return this.itemsService.remove(id, tenantId);
  }
}
