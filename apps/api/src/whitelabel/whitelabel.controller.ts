import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator.js';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { WhiteLabelService } from './whitelabel.service.js';
import { UpdateWhiteLabelDto } from './whitelabel.dto.js';

@ApiTags('whitelabel')
@Controller('whitelabel')
export class WhiteLabelController {
  constructor(
    @Inject(WhiteLabelService)
    private readonly whiteLabelService: WhiteLabelService,
    @Inject(TenantContextService)
    private readonly tenantContext: TenantContextService,
  ) {}

  @Public()
  @Get('resolve')
  @ApiOperation({ summary: 'Resolve tenant white-label config by custom domain or subdomain' })
  resolveByHost(@Query('host') host: string) {
    return this.whiteLabelService.resolveByHost(host || '');
  }

  @Public()
  @Get('localization/:locale')
  @ApiOperation({ summary: 'Get UI and notification localization bundle (en or ny Chichewa)' })
  getLocalization(@Param('locale') locale: string) {
    const normalized = locale === 'ny' ? 'ny' : 'en';
    const tenantId = this.tenantContext.getTenantId();
    return this.whiteLabelService.getLocalizationBundle(normalized, tenantId ?? undefined);
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.MenuRead)
  @Get()
  @ApiOperation({ summary: 'Get white-label configuration for the current tenant' })
  getConfig() {
    const tenantId = this.tenantContext.requireTenantId();
    return this.whiteLabelService.getWhiteLabelConfig(tenantId);
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.TenantManage)
  @Patch()
  @ApiOperation({ summary: 'Update white-label branding, domain, templates, and locale' })
  updateConfig(
    @Body() dto: UpdateWhiteLabelDto,
    @Req() req: { user?: { userId?: string } },
  ) {
    const tenantId = this.tenantContext.requireTenantId();
    return this.whiteLabelService.updateWhiteLabelConfig(
      tenantId,
      dto,
      req.user?.userId,
    );
  }
}
