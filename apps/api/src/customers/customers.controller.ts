import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CustomersService } from './customers.service.js';
import { UpdateCustomerProfileDto, CreateAddressDto, UpdateAddressDto } from './dto/customer.dto.js';

@ApiTags('customers')
@ApiBearerAuth()
@Controller('customers/me')
export class CustomersController {
  constructor(
    @Inject(CustomersService) private readonly customersService: CustomersService,
  ) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get or create my customer profile' })
  @ApiResponse({ status: 200, description: 'Customer profile' })
  getProfile(@Req() req: any) {
    return this.customersService.getOrCreateProfile(req.user.id);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update my customer profile' })
  @ApiResponse({ status: 200, description: 'Updated profile' })
  updateProfile(@Req() req: any, @Body() dto: UpdateCustomerProfileDto) {
    return this.customersService.updateProfile(req.user.id, dto);
  }

  @Get('addresses')
  @ApiOperation({ summary: 'List my delivery addresses' })
  @ApiResponse({ status: 200, description: 'Address list' })
  listAddresses(@Req() req: any) {
    return this.customersService.listAddresses(req.user.id);
  }

  @Post('addresses')
  @ApiOperation({ summary: 'Add a new delivery address' })
  @ApiResponse({ status: 201, description: 'Address created' })
  createAddress(@Req() req: any, @Body() dto: CreateAddressDto) {
    return this.customersService.createAddress(req.user.id, dto);
  }

  @Patch('addresses/:id')
  @ApiOperation({ summary: 'Update a delivery address' })
  @ApiResponse({ status: 200, description: 'Address updated' })
  @ApiResponse({ status: 403, description: 'Address belongs to another user' })
  @ApiResponse({ status: 404, description: 'Address not found' })
  @ApiParam({ name: 'id', description: 'Address UUID' })
  updateAddress(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.customersService.updateAddress(req.user.id, id, dto);
  }

  @Delete('addresses/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a delivery address' })
  @ApiResponse({ status: 204, description: 'Address deleted' })
  @ApiResponse({ status: 403, description: 'Address belongs to another user' })
  @ApiResponse({ status: 404, description: 'Address not found' })
  @ApiParam({ name: 'id', description: 'Address UUID' })
  deleteAddress(@Req() req: any, @Param('id') id: string) {
    return this.customersService.deleteAddress(req.user.id, id);
  }
}
