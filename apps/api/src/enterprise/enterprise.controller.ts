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
import { EnterpriseService } from './enterprise.service.js';
import {
  CompleteStockTransferDto,
  CreateStockTransferDto,
  UpsertBranchMenuOverrideDto,
} from './dto/enterprise.dto.js';

@ApiTags('enterprise-multi-branch')
@ApiBearerAuth()
@Controller('enterprise')
export class EnterpriseController {
  constructor(
    @Inject(EnterpriseService)
    private readonly enterpriseService: EnterpriseService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.MenuWrite)
  @Post('branch-menus/override')
  @ApiOperation({ summary: 'Set branch-specific availability or price override' })
  upsertOverride(@Req() req: any, @Body() dto: UpsertBranchMenuOverrideDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.enterpriseService.upsertBranchMenuOverride(
      tenantId,
      req.user?.id,
      dto,
    );
  }

  @RequirePermissions(Permission.MenuRead)
  @Get('branch-menus/:branchId')
  @ApiOperation({ summary: 'Get effective menu for a specific branch' })
  @ApiParam({ name: 'branchId', description: 'Branch UUID' })
  getBranchMenu(@Param('branchId') branchId: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.enterpriseService.getBranchMenu(tenantId, branchId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('stock-transfers')
  @ApiOperation({ summary: 'Request an inter-branch stock transfer' })
  createTransfer(@Req() req: any, @Body() dto: CreateStockTransferDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.enterpriseService.createStockTransfer(
      tenantId,
      req.user?.id,
      dto,
    );
  }

  @RequirePermissions(Permission.MenuRead)
  @Get('stock-transfers')
  @ApiOperation({ summary: 'List inter-branch stock transfers' })
  listTransfers(@Query('status') status?: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.enterpriseService.listStockTransfers(tenantId, status);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('stock-transfers/:id/complete')
  @ApiOperation({ summary: 'Complete an inter-branch stock transfer' })
  @ApiParam({ name: 'id', description: 'StockTransfer UUID' })
  completeTransfer(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: CompleteStockTransferDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.enterpriseService.completeStockTransfer(
      id,
      tenantId,
      req.user?.id,
      dto,
    );
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Get('reports/branches')
  @ApiOperation({ summary: 'Get branch comparison report for current tenant' })
  getBranchComparison() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.enterpriseService.getBranchComparisonReport(tenantId);
  }
}
