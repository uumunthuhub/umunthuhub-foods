import {
  Body,
  Controller,
  Get,
  Inject,
  MessageEvent,
  Param,
  Patch,
  Post,
  Query,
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
import { KdsService } from './kds.service.js';
import {
  CreateKdsTicketsDto,
  UpdateKdsTicketStatusDto,
} from './dto/kds.dto.js';

@ApiTags('kds')
@ApiBearerAuth()
@Controller('kds')
export class KdsController {
  constructor(
    @Inject(KdsService) private readonly kdsService: KdsService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.KdsUpdate)
  @Post('tickets/route')
  @ApiOperation({ summary: 'Route an order into kitchen station tickets' })
  routeOrder(@Req() req: any, @Body() dto: CreateKdsTicketsDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.kdsService.routeOrderToKds(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.KdsRead)
  @Get('tickets')
  @ApiOperation({ summary: 'List KDS tickets for the current tenant' })
  listTickets(
    @Query('station') station?: string,
    @Query('status') status?: string,
    @Query('branchId') branchId?: string,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.kdsService.listTickets(tenantId, { station, status, branchId });
  }

  @RequirePermissions(Permission.KdsUpdate)
  @Patch('tickets/:id/status')
  @ApiOperation({ summary: 'Update KDS ticket preparation status' })
  @ApiParam({ name: 'id', description: 'KdsTicket UUID' })
  updateStatus(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateKdsTicketStatusDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.kdsService.updateTicketStatus(id, tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.KdsRead)
  @Sse('stream')
  @ApiOperation({ summary: 'Stream real-time KDS ticket events for current tenant (SSE)' })
  stream(): Observable<MessageEvent> {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.kdsService.streamTenantTickets(tenantId);
  }
}
