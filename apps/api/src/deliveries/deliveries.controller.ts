import {
  Body,
  Controller,
  Get,
  Inject,
  MessageEvent,
  Param,
  Patch,
  Post,
  Req,
  Sse,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { DeliveriesService } from './deliveries.service.js';
import {
  AssignDeliveryDto,
  UpdateDeliveryStatusDto,
  UpdateRiderLocationDto,
} from './dto/delivery.dto.js';

@ApiTags('deliveries')
@ApiBearerAuth()
@Controller('deliveries')
export class DeliveriesController {
  constructor(
    @Inject(DeliveriesService)
    private readonly deliveriesService: DeliveriesService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.OrderManage)
  @Post('assign')
  @ApiOperation({ summary: 'Assign or offer a delivery job for an order' })
  assignJob(@Req() req: any, @Body() dto: AssignDeliveryDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.deliveriesService.assignJob(tenantId, req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Get('mine')
  @ApiOperation({ summary: 'List delivery jobs assigned to the current rider' })
  listMine(@Req() req: any) {
    return this.deliveriesService.listMyJobs(req.user.id);
  }

  @RequirePermissions(Permission.OrderRead)
  @Post(':jobId/accept')
  @ApiOperation({ summary: 'Rider accepts an offered delivery job' })
  @ApiParam({ name: 'jobId', description: 'DeliveryJob UUID' })
  acceptJob(@Req() req: any, @Param('jobId') jobId: string) {
    return this.deliveriesService.acceptJob(jobId, req.user.id);
  }

  @RequirePermissions(Permission.OrderRead)
  @Post(':jobId/decline')
  @ApiOperation({ summary: 'Rider declines an offered delivery job' })
  @ApiParam({ name: 'jobId', description: 'DeliveryJob UUID' })
  declineJob(@Req() req: any, @Param('jobId') jobId: string) {
    return this.deliveriesService.declineJob(jobId, req.user.id);
  }

  @RequirePermissions(Permission.OrderRead)
  @Patch(':jobId/status')
  @ApiOperation({ summary: 'Rider updates delivery job status' })
  @ApiParam({ name: 'jobId', description: 'DeliveryJob UUID' })
  updateStatus(
    @Req() req: any,
    @Param('jobId') jobId: string,
    @Body() dto: UpdateDeliveryStatusDto,
  ) {
    return this.deliveriesService.updateJobStatus(jobId, req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Patch(':jobId/location')
  @ApiOperation({ summary: 'Rider shares live GPS coordinates for active job' })
  @ApiParam({ name: 'jobId', description: 'DeliveryJob UUID' })
  updateLocation(
    @Req() req: any,
    @Param('jobId') jobId: string,
    @Body() dto: UpdateRiderLocationDto,
  ) {
    return this.deliveriesService.updateLocation(jobId, req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Get('orders/:orderId/tracking')
  @ApiOperation({ summary: 'Get live delivery tracking snapshot for an order' })
  @ApiParam({ name: 'orderId', description: 'Order UUID' })
  getOrderTracking(@Req() req: any, @Param('orderId') orderId: string) {
    const tenantId = this.tenantCtx.getTenantId();
    return this.deliveriesService.getOrderTracking(
      orderId,
      tenantId ?? undefined,
      tenantId ? undefined : req.user.id,
    );
  }

  @RequirePermissions(Permission.OrderRead)
  @Sse('orders/:orderId/stream')
  @ApiOperation({ summary: 'Stream real-time delivery status & location events (SSE)' })
  @ApiParam({ name: 'orderId', description: 'Order UUID' })
  streamOrderTracking(
    @Param('orderId') orderId: string,
  ): Observable<MessageEvent> {
    return this.deliveriesService.streamOrderTracking(orderId);
  }
}
