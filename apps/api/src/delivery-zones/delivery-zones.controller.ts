import {
  Body,
  Controller,
  Delete,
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
import { DeliveryZonesService } from './delivery-zones.service.js';
import {
  CheckServiceabilityDto,
  CreateDeliveryZoneDto,
  UpdateDeliveryZoneDto,
} from './dto/delivery-zone.dto.js';

@ApiTags('delivery-zones')
@ApiBearerAuth()
@Controller('delivery-zones')
export class DeliveryZonesController {
  constructor(
    @Inject(DeliveryZonesService)
    private readonly deliveryZonesService: DeliveryZonesService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.TenantManage)
  @Post()
  @ApiOperation({ summary: 'Create a delivery zone for the current tenant' })
  create(@Req() req: any, @Body() dto: CreateDeliveryZoneDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.deliveryZonesService.create(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get()
  @ApiOperation({ summary: 'List delivery zones for the current tenant' })
  findAll() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.deliveryZonesService.findAll(tenantId);
  }

  @RequirePermissions(Permission.MenuRead)
  @Post('check')
  @ApiOperation({ summary: 'Check delivery serviceability and fee for an address' })
  checkServiceability(@Body() dto: CheckServiceabilityDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.deliveryZonesService.evaluateServiceability(tenantId, dto);
  }

  @RequirePermissions(Permission.TenantManage)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a delivery zone' })
  @ApiParam({ name: 'id', description: 'DeliveryZone UUID' })
  update(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateDeliveryZoneDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.deliveryZonesService.update(id, tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.TenantManage)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a delivery zone' })
  @ApiParam({ name: 'id', description: 'DeliveryZone UUID' })
  remove(@Req() req: any, @Param('id') id: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.deliveryZonesService.remove(id, tenantId, req.user?.id);
  }
}
