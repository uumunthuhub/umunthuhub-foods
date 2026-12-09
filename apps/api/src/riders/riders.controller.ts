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
import { RidersService } from './riders.service.js';
import {
  RegisterRiderDto,
  RiderShiftNoteDto,
  UpdateRiderAvailabilityDto,
  VerifyRiderDto,
} from './dto/rider.dto.js';

@ApiTags('riders')
@ApiBearerAuth()
@Controller('riders')
export class RidersController {
  constructor(
    @Inject(RidersService) private readonly ridersService: RidersService,
  ) {}

  @RequirePermissions(Permission.OrderRead)
  @Post('register')
  @ApiOperation({ summary: 'Register or update my rider onboarding profile' })
  register(@Req() req: any, @Body() dto: RegisterRiderDto) {
    return this.ridersService.registerOrUpdateProfile(req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Get('me')
  @ApiOperation({ summary: 'Get my rider profile' })
  getMe(@Req() req: any) {
    return this.ridersService.getMyProfile(req.user.id);
  }

  @RequirePermissions(Permission.OrderRead)
  @Patch('me/availability')
  @ApiOperation({ summary: 'Update my rider availability status & coordinates' })
  setAvailability(@Req() req: any, @Body() dto: UpdateRiderAvailabilityDto) {
    return this.ridersService.setAvailability(req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Post('me/shifts/start')
  @ApiOperation({ summary: 'Start a rider shift and mark available' })
  startShift(@Req() req: any, @Body() dto: RiderShiftNoteDto) {
    return this.ridersService.startShift(req.user.id, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Patch('me/shifts/:shiftId/end')
  @ApiOperation({ summary: 'End an active rider shift and mark offline' })
  @ApiParam({ name: 'shiftId', description: 'RiderShift UUID' })
  endShift(
    @Req() req: any,
    @Param('shiftId') shiftId: string,
    @Body() dto: RiderShiftNoteDto,
  ) {
    return this.ridersService.endShift(req.user.id, shiftId, dto);
  }

  @RequirePermissions(Permission.OrderRead)
  @Get('me/earnings')
  @ApiOperation({ summary: 'Get my rider shift & earnings history' })
  getEarnings(@Req() req: any) {
    return this.ridersService.getEarningsHistory(req.user.id);
  }

  @RequirePermissions(Permission.PlatformAdmin)
  @Get()
  @ApiOperation({ summary: 'List riders (Platform Admin)' })
  listRiders(
    @Query('verificationStatus') verificationStatus?: string,
    @Query('availabilityStatus') availabilityStatus?: string,
  ) {
    return this.ridersService.listRiders({
      verificationStatus,
      availabilityStatus,
    });
  }

  @RequirePermissions(Permission.PlatformAdmin)
  @Patch(':id/verify')
  @ApiOperation({ summary: 'Approve, reject, or suspend a rider (Platform Admin)' })
  @ApiParam({ name: 'id', description: 'RiderProfile UUID' })
  verifyRider(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: VerifyRiderDto,
  ) {
    return this.ridersService.verifyRider(id, req.user.id, dto);
  }
}
