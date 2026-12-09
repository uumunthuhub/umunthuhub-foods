import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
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
import { NotificationsService } from './notifications.service.js';
import { SendNotificationDto } from './dto/notification.dto.js';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.OrderManage)
  @Post('send')
  @ApiOperation({ summary: 'Queue an async notification (push, email, sms, whatsapp)' })
  send(@Req() req: any, @Body() dto: SendNotificationDto) {
    const tenantId = this.tenantCtx.getTenantId();
    return this.notificationsService.enqueueNotification(
      tenantId ?? undefined,
      req.user?.id,
      dto,
    );
  }

  @RequirePermissions(Permission.OrderRead)
  @Get()
  @ApiOperation({ summary: 'List notification logs for the current tenant' })
  list(
    @Query('channel') channel?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.notificationsService.listNotifications(tenantId, {
      channel,
      status,
    });
  }

  @RequirePermissions(Permission.OrderManage)
  @Post(':id/retry')
  @ApiOperation({ summary: 'Retry a failed or skipped notification' })
  @ApiParam({ name: 'id', description: 'NotificationLog UUID' })
  retry(@Param('id') id: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.notificationsService.retryNotification(id, tenantId);
  }
}
