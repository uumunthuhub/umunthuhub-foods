import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { InventoryService } from './inventory.service.js';
import {
  AdjustStockDto,
  CreateIngredientBatchDto,
  CreateIngredientDto,
  RecordWastageDto,
  UpdateIngredientDto,
  UpsertRecipeItemDto,
} from './dto/inventory.dto.js';

@ApiTags('inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(
    @Inject(InventoryService)
    private readonly inventoryService: InventoryService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.MenuWrite)
  @Post('ingredients')
  @ApiOperation({ summary: 'Create an ingredient in tenant inventory' })
  createIngredient(@Req() req: any, @Body() dto: CreateIngredientDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.createIngredient(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get('ingredients')
  @ApiOperation({ summary: 'List ingredients (optionally filter low-stock)' })
  listIngredients(
    @Query('branchId') branchId?: string,
    @Query('lowStockOnly') lowStockOnly?: string,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.listIngredients(tenantId, {
      branchId,
      lowStockOnly: lowStockOnly === 'true',
    });
  }

  @RequirePermissions(Permission.MenuWrite)
  @Patch('ingredients/:id')
  @ApiOperation({ summary: 'Update ingredient metadata or reorder threshold' })
  @ApiParam({ name: 'id', description: 'Ingredient UUID' })
  updateIngredient(@Param('id') id: string, @Body() dto: UpdateIngredientDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.updateIngredient(id, tenantId, dto);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('ingredients/:id/adjust')
  @ApiOperation({ summary: 'Adjust or restock ingredient quantity' })
  @ApiParam({ name: 'id', description: 'Ingredient UUID' })
  adjustStock(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: AdjustStockDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.adjustStock(id, tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('ingredients/:id/wastage')
  @ApiOperation({ summary: 'Record ingredient wastage' })
  @ApiParam({ name: 'id', description: 'Ingredient UUID' })
  recordWastage(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: RecordWastageDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.recordWastage(id, tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get('movements')
  @ApiOperation({ summary: 'List stock movement history' })
  listMovements(@Query('ingredientId') ingredientId?: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.listMovements(tenantId, ingredientId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('recipes')
  @ApiOperation({ summary: 'Link a menu item to an ingredient recipe' })
  upsertRecipeItem(@Req() req: any, @Body() dto: UpsertRecipeItemDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.upsertRecipeItem(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get('recipes/menu-item/:menuItemId')
  @ApiOperation({ summary: 'List recipe ingredients for a menu item' })
  listRecipe(@Param('menuItemId') menuItemId: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.listRecipeForMenuItem(menuItemId, tenantId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Delete('recipes/:id')
  @ApiOperation({ summary: 'Remove a recipe ingredient link' })
  deleteRecipe(@Param('id') id: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.deleteRecipeItem(id, tenantId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('batches')
  @ApiOperation({ summary: 'Receive a tracked ingredient batch with optional expiry' })
  addBatch(@Req() req: any, @Body() dto: CreateIngredientBatchDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.inventoryService.addBatch(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get('batches/expiring')
  @ApiOperation({ summary: 'List ingredient batches expiring within N days' })
  listExpiringBatches(@Query('withinDays') withinDays?: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    const days = withinDays ? Number(withinDays) : 7;
    return this.inventoryService.listExpiringBatches(
      tenantId,
      Number.isFinite(days) ? days : 7,
    );
  }
}
