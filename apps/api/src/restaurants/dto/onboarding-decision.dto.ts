import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

export class OnboardingDecisionDto {
  @ApiProperty({ enum: ['pending', 'approved', 'suspended'] })
  @IsIn(['pending', 'approved', 'suspended'])
  approvalStatus!: 'pending' | 'approved' | 'suspended';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class SetServiceabilityDto {
  @ApiProperty()
  @IsBoolean()
  isOpen!: boolean;
}

