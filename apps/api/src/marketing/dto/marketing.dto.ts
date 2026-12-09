import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePromotionDto {
  @ApiProperty({ example: 'WELCOME20' })
  @IsNotEmpty()
  @IsString()
  code: string;

  @ApiPropertyOptional({ example: '20% off your first order' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: ['percentage', 'fixed'] })
  @IsNotEmpty()
  @IsIn(['percentage', 'fixed'])
  discountType: 'percentage' | 'fixed';

  @ApiProperty({ example: 20 })
  @IsNumber()
  @Min(0.01)
  discountValue: number;

  @ApiPropertyOptional({ example: 3000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minOrder?: number;

  @ApiPropertyOptional({ example: 5000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxDiscount?: number;

  @ApiPropertyOptional({ example: 500 })
  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number;

  @ApiPropertyOptional({ enum: ['all', 'first_time', 'vip', 'churn_risk'] })
  @IsOptional()
  @IsIn(['all', 'first_time', 'vip', 'churn_risk'])
  targetSegment?: 'all' | 'first_time' | 'vip' | 'churn_risk';

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59Z' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}

export class ValidatePromoCodeDto {
  @ApiProperty({ example: 'WELCOME20' })
  @IsNotEmpty()
  @IsString()
  code: string;

  @ApiProperty({ example: 6000 })
  @IsNumber()
  @Min(0)
  subtotal: number;
}

export class RedeemPointsDto {
  @ApiProperty({ example: 250 })
  @IsInt()
  @Min(1)
  points: number;

  @ApiPropertyOptional({ example: 'Redeemed for free delivery' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class ApplyReferralDto {
  @ApiProperty({ example: 'UMN-A1B2C3' })
  @IsNotEmpty()
  @IsString()
  referralCode: string;
}

export class TrackAbandonedCartDto {
  @ApiProperty({ example: [{ menuItemId: 'uuid', name: 'Burger', quantity: 1 }] })
  @IsArray()
  items: Record<string, unknown>[];

  @ApiProperty({ example: 4500 })
  @IsNumber()
  @Min(0)
  subtotal: number;

  @ApiPropertyOptional({ example: 'MWK' })
  @IsOptional()
  @IsString()
  currency?: string;
}
