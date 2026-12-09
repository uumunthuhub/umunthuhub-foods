import {
  Body,
  Controller,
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
import { PurchasingService } from './purchasing.service.js';
import {
  CreatePurchaseOrderDto,
  CreateSupplierDto,
  ReceiveGoodsDto,
  UpdateSupplierDto,
} from './dto/purchasing.dto.js';

@ApiTags('purchasing')
@ApiBearerAuth()
@Controller('purchasing')
export class PurchasingController {
  constructor(
    @Inject(PurchasingService)
    private readonly purchasingService: PurchasingService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.MenuWrite)
  @Post('suppliers')
  @ApiOperation({ summary: 'Create a supplier in tenant directory' })
  createSupplier(@Req() req: any, @Body() dto: CreateSupplierDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.purchasingService.createSupplier(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get('suppliers')
  @ApiOperation({ summary: 'List tenant suppliers' })
  listSuppliers() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.purchasingService.listSuppliers(tenantId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Patch('suppliers/:id')
  @ApiOperation({ summary: 'Update supplier details' })
  @ApiParam({ name: 'id', description: 'Supplier UUID' })
  updateSupplier(@Param('id') id: string, @Body() dto: UpdateSupplierDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.purchasingService.updateSupplier(id, tenantId, dto);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('orders')
  @ApiOperation({ summary: 'Create a purchase order' })
  createPurchaseOrder(@Req() req: any, @Body() dto: CreatePurchaseOrderDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.purchasingService.createPurchaseOrder(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get('orders')
  @ApiOperation({ summary: 'List purchase orders for current tenant' })
  listPurchaseOrders(@Query('status') status?: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.purchasingService.listPurchaseOrders(tenantId, status);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('orders/:id/receive')
  @ApiOperation({ summary: 'Receive goods against a purchase order' })
  @ApiParam({ name: 'id', description: 'PurchaseOrder UUID' })
  receiveGoods(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ReceiveGoodsDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.purchasingService.receiveGoods(id, tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Get('valuation')
  @ApiOperation({ summary: 'Get inventory valuation report for current tenant' })
  getValuationReport() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.purchasingService.getInventoryValuationReport(tenantId);
  }
}
