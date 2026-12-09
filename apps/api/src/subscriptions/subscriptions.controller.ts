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
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator.js';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { SubscriptionsService } from './subscriptions.service.js';
import {
  AssignTenantPlanDto,
  CreatePlanDto,
  CreateSubscriptionCheckoutDto,
  RecordUsageDto,
  SelfServeOnboardDto,
  UpdatePlanDto,
} from './subscriptions.dto.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';

@ApiTags('subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(
    @Inject(SubscriptionsService)
    private readonly subscriptionsService: SubscriptionsService,
    @Inject(TenantContextService)
    private readonly tenantContext: TenantContextService,
  ) {}

  @Public()
  @Get('plans')
  @ApiOperation({ summary: 'List available SaaS subscription plans' })
  listPlans(@Query('includeInactive') includeInactive?: string) {
    return this.subscriptionsService.listPlans(includeInactive === 'true');
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.PlatformAdmin)
  @Post('plans/seed')
  @ApiOperation({ summary: 'Seed default Starter, Growth, and Enterprise plans' })
  seedDefaultPlans() {
    return this.subscriptionsService.seedDefaultPlans();
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.PlatformAdmin)
  @Post('plans')
  @ApiOperation({ summary: 'Create a custom subscription plan' })
  createPlan(@Body() dto: CreatePlanDto) {
    return this.subscriptionsService.createPlan(dto);
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.PlatformAdmin)
  @Patch('plans/:id')
  @ApiOperation({ summary: 'Update a subscription plan' })
  updatePlan(@Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.subscriptionsService.updatePlan(id, dto);
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.FinancialsRead)
  @Get('current')
  @ApiOperation({ summary: 'Get current tenant subscription and usage summary' })
  getCurrentSubscription() {
    const tenantId = this.tenantContext.requireTenantId();
    return this.subscriptionsService.getTenantUsageSummary(tenantId);
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.PlatformAdmin)
  @Post('tenants/:tenantId/assign')
  @ApiOperation({ summary: 'Assign or update a tenant subscription plan' })
  assignTenantPlan(
    @Param('tenantId') tenantId: string,
    @Body() dto: AssignTenantPlanDto,
    @Req() req: { user?: { userId?: string } },
  ) {
    return this.subscriptionsService.assignTenantPlan(
      tenantId,
      dto,
      req.user?.userId,
    );
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.MenuRead)
  @Get('entitlements/:featureKey')
  @ApiOperation({ summary: 'Check if current tenant is entitled to a feature' })
  checkEntitlement(@Param('featureKey') featureKey: string) {
    const tenantId = this.tenantContext.requireTenantId();
    return this.subscriptionsService.checkEntitlement(tenantId, featureKey);
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.TenantManage)
  @Post('usage')
  @ApiOperation({ summary: 'Record metered usage for the current tenant' })
  recordUsage(@Body() dto: RecordUsageDto) {
    const tenantId = this.tenantContext.requireTenantId();
    return this.subscriptionsService.recordUsage(tenantId, dto);
  }

  @ApiBearerAuth()
  @Post('onboard')
  @ApiOperation({ summary: 'Self-serve tenant provisioning and subscription onboarding' })
  selfServeOnboard(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: SelfServeOnboardDto,
  ) {
    return this.subscriptionsService.selfServeOnboard(req.user, dto);
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.TenantManage)
  @Post('billing/checkout')
  @ApiOperation({ summary: 'Create subscription invoice and initiate payment collection' })
  createBillingCheckout(
    @Req() req: { user?: { email?: string } },
    @Body() dto: CreateSubscriptionCheckoutDto,
  ) {
    const tenantId = this.tenantContext.requireTenantId();
    return this.subscriptionsService.createBillingCheckout(
      tenantId,
      req.user?.email,
      dto,
    );
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.FinancialsRead)
  @Get('invoices')
  @ApiOperation({ summary: 'List subscription billing invoices for the current tenant' })
  listInvoices() {
    const tenantId = this.tenantContext.requireTenantId();
    return this.subscriptionsService.listTenantInvoices(tenantId);
  }

  @ApiBearerAuth()
  @RequirePermissions(Permission.PlatformAdmin)
  @Post('invoices/:invoiceId/mark-paid')
  @ApiOperation({ summary: 'Mark a subscription invoice as paid and activate subscription' })
  markInvoicePaid(
    @Param('invoiceId') invoiceId: string,
    @Body() body: { externalRef?: string },
    @Req() req: { user?: { userId?: string } },
  ) {
    return this.subscriptionsService.markInvoicePaid(
      invoiceId,
      body?.externalRef,
      req.user?.userId,
    );
  }
}
