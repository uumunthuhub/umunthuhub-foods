import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { OrdersService } from './orders.service.js';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto.js';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(
    @Inject(OrdersService) private readonly ordersService: OrdersService,
    @Inject(TenantContextService) private readonly tenantCtx: TenantContextService,
  ) {}

  /** Customer: place a new order */
  @RequirePermissions(Permission.OrderCreate)
  @Post()
  @ApiOperation({ summary: 'Place a new order' })
  @ApiResponse({ status: 201, description: 'Order placed' })
  createOrder(@Req() req: any, @Body() dto: CreateOrderDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.ordersService.createOrder(req.user.id, tenantId, dto);
  }

  /** Customer: list my orders */
  @RequirePermissions(Permission.OrderRead)
  @Get('mine')
  @ApiOperation({ summary: 'List my orders' })
  listMine(@Req() req: any) {
    return this.ordersService.findByCustomer(req.user.id);
  }

  /** Staff/Admin: list all orders for the current tenant */
  @RequirePermissions(Permission.OrderManage)
  @Get()
  @ApiOperation({ summary: 'List all orders for current tenant (staff)' })
  listForTenant() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.ordersService.findByTenant(tenantId);
  }

  /** Get a single order — tenant staff or owning customer */
  @RequirePermissions(Permission.OrderRead)
  @Get(':id')
  @ApiOperation({ summary: 'Get order by id' })
  @ApiParam({ name: 'id', description: 'Order UUID' })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 404 })
  getOrder(@Req() req: any, @Param('id') id: string) {
    const tenantId = this.tenantCtx.getTenantId();
    // If tenant context present, scope to tenant; customer sees own orders
    return this.ordersService.findById(id, tenantId ?? undefined, req.user.id);
  }

  /** Staff: advance order status */
  @RequirePermissions(Permission.OrderManage)
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update order status (staff)' })
  @ApiParam({ name: 'id', description: 'Order UUID' })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 400, description: 'Invalid status transition' })
  updateStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.ordersService.updateStatus(id, tenantId, dto);
  }

  /** Customer: cancel their own order */
  @RequirePermissions(Permission.OrderCancel)
  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel order (customer)' })
  @ApiParam({ name: 'id', description: 'Order UUID' })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 400, description: 'Cannot cancel at this stage' })
  cancelOrder(@Req() req: any, @Param('id') id: string, @Body() body: { reason?: string }) {
    return this.ordersService.cancelByCustomer(id, req.user.id, body.reason);
  }
}

