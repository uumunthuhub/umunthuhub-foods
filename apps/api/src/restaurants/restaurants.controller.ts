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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { UserRole } from '../auth/auth.types.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { RestaurantsService } from './restaurants.service.js';
import { CreateRestaurantDto } from './dto/create-restaurant.dto.js';
import { UpdateRestaurantDto } from './dto/update-restaurant.dto.js';
import {
  OnboardingDecisionDto,
  SetServiceabilityDto,
} from './dto/onboarding-decision.dto.js';

@ApiTags('restaurants')
@Controller('restaurants')
export class RestaurantsController {
  constructor(
    @Inject(RestaurantsService)
    private readonly restaurantsService: RestaurantsService,
  ) {}

  @Public()
  @Get('public/serviceable')
  @ApiOperation({ summary: 'List approved and active restaurants' })
  findPublicServiceable(@Query('city') city?: string) {
    return this.restaurantsService.findPublicServiceable(city);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get all restaurants' })
  @ApiResponse({ status: 200, description: 'Returns array of restaurants' })
  findAll() {
    return this.restaurantsService.findAll();
  }

  @Get('tenant/:tenantId')
  @ApiBearerAuth()
  @RequirePermissions(Permission.MenuRead)
  @ApiOperation({ summary: 'Get restaurants scoped to a tenant' })
  findByTenant(@Param('tenantId') tenantId: string) {
    return this.restaurantsService.findByTenant(tenantId);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get restaurant by ID' })
  @ApiResponse({ status: 200, description: 'Returns restaurant details' })
  @ApiResponse({ status: 404, description: 'Restaurant not found' })
  findById(@Param('id') id: string) {
    return this.restaurantsService.findById(id);
  }

  @Roles(UserRole.Vendor, UserRole.Admin)
  @Post('onboard')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit a new restaurant for onboarding approval' })
  @ApiResponse({ status: 201, description: 'Onboarding application created' })
  onboard(
    @Body() dto: CreateRestaurantDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.restaurantsService.onboard(dto, user.id);
  }

  @Roles(UserRole.Admin)
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create new restaurant (Admin only)' })
  @ApiResponse({ status: 201, description: 'Restaurant created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(@Body() dto: CreateRestaurantDto) {
    return this.restaurantsService.create(dto);
  }

  @Roles(UserRole.Admin)
  @Patch(':id/approval')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve or suspend a restaurant (Admin only)' })
  updateApproval(
    @Param('id') id: string,
    @Body() dto: OnboardingDecisionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.restaurantsService.updateApprovalStatus(id, dto, user.id);
  }

  @Roles(UserRole.Admin, UserRole.Vendor)
  @RequirePermissions(Permission.TenantManage)
  @Patch(':id/serviceability')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Toggle restaurant open/closed serviceability' })
  setServiceability(
    @Param('id') id: string,
    @Body() dto: SetServiceabilityDto,
  ) {
    return this.restaurantsService.setServiceability(id, dto.isOpen);
  }

  @Roles(UserRole.Admin, UserRole.Vendor)
  @Patch(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update restaurant (Admin or Vendor owner)' })
  @ApiResponse({ status: 200, description: 'Restaurant updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Restaurant not found' })
  update(@Param('id') id: string, @Body() dto: UpdateRestaurantDto) {
    return this.restaurantsService.update(id, dto);
  }

  @Roles(UserRole.Admin)
  @Delete(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete restaurant (Admin only)' })
  @ApiResponse({ status: 200, description: 'Restaurant deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Restaurant not found' })
  remove(@Param('id') id: string) {
    return this.restaurantsService.remove(id);
  }
}
