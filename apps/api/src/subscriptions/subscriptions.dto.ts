import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreatePlanDto {
  @ApiProperty({ example: 'growth' })
  @IsString()
  code!: string;

  @ApiProperty({ example: 'Growth Kitchen' })
  @IsString()
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 45000 })
  @IsNumber()
  @Min(0)
  monthlyPriceMwk!: number;

  @ApiProperty({ example: 450000 })
  @IsNumber()
  @Min(0)
  annualPriceMwk!: number;

  @ApiPropertyOptional({ example: 'MWK' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({
    example: { kds: true, pos: true, multiBranch: true, whiteLabel: false },
  })
  @IsOptional()
  @IsObject()
  features?: Record<string, boolean>;

  @ApiPropertyOptional({
    example: { maxBranches: 5, maxStaff: 25, monthlyOrders: 2500 },
  })
  @IsOptional()
  @IsObject()
  limits?: Record<string, number>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdatePlanDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  monthlyPriceMwk?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  annualPriceMwk?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  features?: Record<string, boolean>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  limits?: Record<string, number>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class AssignTenantPlanDto {
  @ApiProperty({ example: 'growth' })
  @IsString()
  planCode!: string;

  @ApiPropertyOptional({ enum: ['monthly', 'annual'], default: 'monthly' })
  @IsOptional()
  @IsIn(['monthly', 'annual'])
  billingCycle?: 'monthly' | 'annual';

  @ApiPropertyOptional({
    enum: ['trialing', 'active', 'past_due', 'canceled'],
    default: 'active',
  })
  @IsOptional()
  @IsIn(['trialing', 'active', 'past_due', 'canceled'])
  status?: 'trialing' | 'active' | 'past_due' | 'canceled';
}

export class RecordUsageDto {
  @ApiProperty({ example: 'orders' })
  @IsString()
  metricKey!: string;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  delta?: number;

  @ApiPropertyOptional({ example: '2026-12' })
  @IsOptional()
  @IsString()
  periodKey?: string;
}

export class SelfServeOnboardDto {
  @ApiProperty({ example: 'Mulanje Kitchens Ltd' })
  @IsString()
  organizationName!: string;

  @ApiProperty({ example: 'Mulanje Grill' })
  @IsString()
  tenantName!: string;

  @ApiProperty({ example: 'mulanje-grill' })
  @IsString()
  slug!: string;

  @ApiPropertyOptional({ example: 'Blantyre' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: '+265991234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'starter', default: 'starter' })
  @IsOptional()
  @IsString()
  planCode?: string;

  @ApiPropertyOptional({ enum: ['monthly', 'annual'], default: 'monthly' })
  @IsOptional()
  @IsIn(['monthly', 'annual'])
  billingCycle?: 'monthly' | 'annual';

  @ApiPropertyOptional({ enum: ['paychangu', 'airtel_money', 'tnm_mpamba'] })
  @IsOptional()
  @IsIn(['paychangu', 'airtel_money', 'tnm_mpamba'])
  paymentMethod?: 'paychangu' | 'airtel_money' | 'tnm_mpamba';

  @ApiPropertyOptional({ example: '+265991234567' })
  @IsOptional()
  @IsString()
  paymentPhone?: string;

  @ApiPropertyOptional({ example: 'https://admin.umunthuhub.com/billing/return' })
  @IsOptional()
  @IsString()
  returnUrl?: string;
}

export class CreateSubscriptionCheckoutDto {
  @ApiProperty({ example: 'growth' })
  @IsString()
  planCode!: string;

  @ApiPropertyOptional({ enum: ['monthly', 'annual'], default: 'monthly' })
  @IsOptional()
  @IsIn(['monthly', 'annual'])
  billingCycle?: 'monthly' | 'annual';

  @ApiProperty({ enum: ['paychangu', 'airtel_money', 'tnm_mpamba'] })
  @IsIn(['paychangu', 'airtel_money', 'tnm_mpamba'])
  paymentMethod!: 'paychangu' | 'airtel_money' | 'tnm_mpamba';

  @ApiPropertyOptional({ example: '+265991234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'https://admin.umunthuhub.com/billing/return' })
  @IsOptional()
  @IsString()
  returnUrl?: string;
}
