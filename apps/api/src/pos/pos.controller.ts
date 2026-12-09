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
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { PosService } from './pos.service.js';
import {
  ClosePosShiftDto,
  CreatePosOrderDto,
  OpenPosShiftDto,
} from './dto/pos.dto.js';

@ApiTags('pos')
@ApiBearerAuth()
@Controller('pos')
export class PosController {
  constructor(
    @Inject(PosService) private readonly posService: PosService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.OrderCreate)
  @Post('shifts/open')
  @ApiOperation({ summary: 'Open a POS cashier shift' })
  openShift(@Req() req: any, @Body() dto: OpenPosShiftDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.posService.openShift(tenantId, req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Get('shifts/active')
  @ApiOperation({ summary: 'Get active POS shift for current cashier' })
  getActiveShift(@Req() req: any) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.posService.getActiveShift(tenantId, req.user.id);
  }

  @RequirePermissions(Permission.OrderManage)
  @Patch('shifts/:shiftId/close')
  @ApiOperation({ summary: 'Close a POS shift and reconcile cash variance' })
  @ApiParam({ name: 'shiftId', description: 'PosShift UUID' })
  closeShift(
    @Req() req: any,
    @Param('shiftId') shiftId: string,
    @Body() dto: ClosePosShiftDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.posService.closeShift(shiftId, tenantId, req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderCreate)
  @Post('orders')
  @ApiOperation({ summary: 'Create a walk-in or collection POS order' })
  createPosOrder(@Req() req: any, @Body() dto: CreatePosOrderDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.posService.createPosOrder(tenantId, req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Get('orders/:orderId/receipt')
  @ApiOperation({ summary: 'Generate printable POS receipt for an order' })
  @ApiParam({ name: 'orderId', description: 'Order UUID' })
  getReceipt(@Param('orderId') orderId: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.posService.generateReceipt(orderId, tenantId);
  }
}
