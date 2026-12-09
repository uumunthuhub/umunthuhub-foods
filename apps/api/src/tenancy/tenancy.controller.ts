import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { UserRole } from '../auth/auth.types.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { TenancyService } from './tenancy.service.js';
import {
  CreateBranchDto,
  CreateOrganizationDto,
  CreateTenantDto,
  UpdateBranchDto,
  UpdateTenantDto,
  UpsertMembershipDto,
} from './dto/tenancy.dto.js';

@ApiTags('tenancy')
@ApiBearerAuth()
@Roles(UserRole.Admin, UserRole.Vendor, UserRole.Corporate)
@Controller()
export class TenancyController {
  constructor(private readonly tenancyService: TenancyService) {}

  @Post('organizations')
  @ApiOperation({ summary: 'Create an organization' })
  createOrganization(@Body() dto: CreateOrganizationDto) {
    return this.tenancyService.createOrganization(dto);
  }

  @Get('organizations')
  @ApiOperation({ summary: 'List accessible organizations' })
  listOrganizations(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.listOrganizations(user);
  }

  @Get('organizations/:id')
  @ApiOperation({ summary: 'Get organization by ID' })
  getOrganization(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.getOrganizationById(id, user);
  }

  @Post('tenants')
  @ApiOperation({ summary: 'Create a tenant under an organization' })
  createTenant(
    @Body() dto: CreateTenantDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.createTenant(dto, user);
  }

  @Get('tenants')
  @ApiOperation({ summary: 'List accessible tenants' })
  listTenants(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.listTenants(user);
  }

  @Get('tenants/:id')
  @ApiOperation({ summary: 'Get tenant details and branches' })
  getTenant(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.getTenantById(id, user);
  }

  @Patch('tenants/:id')
  @ApiOperation({ summary: 'Update tenant configuration and regional settings' })
  updateTenant(
    @Param('id') id: string,
    @Body() dto: UpdateTenantDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.updateTenant(id, dto, user);
  }

  @Post('tenants/:tenantId/branches')
  @ApiOperation({ summary: 'Create a branch for a tenant' })
  createBranch(
    @Param('tenantId') tenantId: string,
    @Body() dto: CreateBranchDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.createBranch(tenantId, dto, user);
  }

  @Get('tenants/:tenantId/branches')
  @ApiOperation({ summary: 'List branches for a tenant' })
  listBranches(
    @Param('tenantId') tenantId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.listBranches(tenantId, user);
  }

  @Patch('tenants/:tenantId/branches/:branchId')
  @ApiOperation({ summary: 'Update a tenant branch' })
  updateBranch(
    @Param('tenantId') tenantId: string,
    @Param('branchId') branchId: string,
    @Body() dto: UpdateBranchDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.updateBranch(tenantId, branchId, dto, user);
  }

  @Post('tenants/:tenantId/memberships')
  @RequirePermissions(Permission.StaffManage)
  @ApiOperation({ summary: 'Assign or update a user role within a tenant' })
  upsertMembership(
    @Param('tenantId') tenantId: string,
    @Body() dto: UpsertMembershipDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.upsertMembership(tenantId, dto, user);
  }

  @Get('tenants/:tenantId/memberships')
  @RequirePermissions(Permission.StaffManage)
  @ApiOperation({ summary: 'List tenant role memberships' })
  listMemberships(
    @Param('tenantId') tenantId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.listMemberships(tenantId, user);
  }

  @Delete('tenants/:tenantId/memberships/:userId')
  @RequirePermissions(Permission.StaffManage)
  @ApiOperation({ summary: 'Deactivate a user membership in a tenant' })
  deactivateMembership(
    @Param('tenantId') tenantId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancyService.deactivateMembership(tenantId, userId, user);
  }
}

