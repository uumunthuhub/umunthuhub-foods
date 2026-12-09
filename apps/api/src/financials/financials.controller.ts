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
import { FinancialsService } from './financials.service.js';
import {
  CreateSettlementDto,
  FinancialReportQueryDto,
  MarkSettlementPaidDto,
} from './dto/financials.dto.js';

@ApiTags('financials')
@ApiBearerAuth()
@Controller('financials')
export class FinancialsController {
  constructor(
    @Inject(FinancialsService)
    private readonly financialsService: FinancialsService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.FinancialsRead)
  @Get('pnl')
  @ApiOperation({ summary: 'Get P&L, tax, commission, and settlement report' })
  getPnl(@Query() query: FinancialReportQueryDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.financialsService.getFinancialPnlReport(tenantId, query);
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Get('pnl/export')
  @ApiOperation({ summary: 'Export P&L financial report as CSV' })
  exportPnl(@Query() query: FinancialReportQueryDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.financialsService.exportFinancialReportCsv(tenantId, query);
  }

  @RequirePermissions(Permission.PlatformAdmin)
  @Post('settlements')
  @ApiOperation({ summary: 'Create a restaurant settlement snapshot' })
  createSettlement(@Req() req: any, @Body() dto: CreateSettlementDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.financialsService.createSettlement(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Get('settlements')
  @ApiOperation({ summary: 'List settlements for current tenant' })
  listSettlements() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.financialsService.listSettlements(tenantId);
  }

  @RequirePermissions(Permission.PlatformAdmin)
  @Patch('settlements/:id/paid')
  @ApiOperation({ summary: 'Mark a settlement as paid' })
  @ApiParam({ name: 'id', description: 'Settlement UUID' })
  markPaid(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: MarkSettlementPaidDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.financialsService.markSettlementPaid(
      id,
      tenantId,
      req.user?.id,
      dto,
    );
  }
}
