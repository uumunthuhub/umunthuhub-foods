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
import { ReportingService } from './reporting.service.js';
import {
  CreateWebhookSubscriptionDto,
  DispatchWebhookDto,
  OperationalReportQueryDto,
  UpdateWebhookSubscriptionDto,
} from './dto/reporting.dto.js';

@ApiTags('reporting-and-webhooks')
@ApiBearerAuth()
@Controller()
export class ReportingController {
  constructor(
    @Inject(ReportingService)
    private readonly reportingService: ReportingService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.FinancialsRead)
  @Get('reports/operations')
  @ApiOperation({ summary: 'Get tenant-scoped order, delivery, and payment report' })
  getOperationalReport(@Query() query: OperationalReportQueryDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.reportingService.getOperationalReport(tenantId, query);
  }

  @RequirePermissions(Permission.TenantManage)
  @Post('webhooks/subscriptions')
  @ApiOperation({ summary: 'Create an outbound webhook subscription' })
  createSubscription(@Req() req: any, @Body() dto: CreateWebhookSubscriptionDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.reportingService.createSubscription(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.TenantManage)
  @Get('webhooks/subscriptions')
  @ApiOperation({ summary: 'List outbound webhook subscriptions' })
  listSubscriptions() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.reportingService.listSubscriptions(tenantId);
  }

  @RequirePermissions(Permission.TenantManage)
  @Patch('webhooks/subscriptions/:id')
  @ApiOperation({ summary: 'Update an outbound webhook subscription' })
  @ApiParam({ name: 'id', description: 'WebhookSubscription UUID' })
  updateSubscription(
    @Param('id') id: string,
    @Body() dto: UpdateWebhookSubscriptionDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.reportingService.updateSubscription(id, tenantId, dto);
  }

  @RequirePermissions(Permission.TenantManage)
  @Delete('webhooks/subscriptions/:id')
  @ApiOperation({ summary: 'Delete an outbound webhook subscription' })
  @ApiParam({ name: 'id', description: 'WebhookSubscription UUID' })
  deleteSubscription(@Param('id') id: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.reportingService.deleteSubscription(id, tenantId);
  }

  @RequirePermissions(Permission.TenantManage)
  @Post('webhooks/dispatch')
  @ApiOperation({ summary: 'Dispatch a signed outbound webhook event' })
  dispatchEvent(@Body() dto: DispatchWebhookDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.reportingService.dispatchEvent(tenantId, dto.event, dto.payload);
  }

  @RequirePermissions(Permission.TenantManage)
  @Get('webhooks/deliveries')
  @ApiOperation({ summary: 'List outbound webhook delivery logs' })
  listDeliveryLogs(@Query('subscriptionId') subscriptionId?: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.reportingService.listDeliveryLogs(tenantId, subscriptionId);
  }
}
