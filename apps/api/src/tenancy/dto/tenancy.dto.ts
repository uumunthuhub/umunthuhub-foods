import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class CreateOrganizationDto {
  @ApiProperty({ example: 'Lilongwe Grill Group' })
  @IsString()
  name!: string;

  @ApiProperty({ example: 'lilongwe-grill-group' })
  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'slug must contain lowercase letters, numbers, and hyphens only',
  })
  slug!: string;

  @ApiPropertyOptional({ example: 'Lilongwe Grill Ltd' })
  @IsOptional()
  @IsString()
  legalName?: string;

  @ApiPropertyOptional({ example: 'TPIN-123456' })
  @IsOptional()
  @IsString()
  taxId?: string;

  @ApiProperty({ example: 'owner@lilongwegrill.mw' })
  @IsEmail()
  ownerEmail!: string;

  @ApiPropertyOptional({ example: 'restaurant' })
  @IsOptional()
  @IsString()
  businessType?: string;

  @ApiPropertyOptional({ example: 'MW', default: 'MW' })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({ example: 'MWK', default: 'MWK' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ example: 'en', default: 'en' })
  @IsOptional()
  @IsString()
  locale?: string;
}

export class CreateTenantDto {
  @ApiProperty({ format: 'uuid' })
  @IsString()
  organizationId!: string;

  @ApiProperty({ example: 'Lilongwe Grill' })
  @IsString()
  name!: string;

  @ApiProperty({ example: 'lilongwe-grill' })
  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'slug must contain lowercase letters, numbers, and hyphens only',
  })
  slug!: string;

  @ApiPropertyOptional({ example: 'order.lilongwegrill.mw' })
  @IsOptional()
  @IsString()
  customDomain?: string;

  @ApiPropertyOptional({ example: 'MWK', default: 'MWK' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ example: 'en', default: 'en' })
  @IsOptional()
  @IsString()
  locale?: string;

  @ApiPropertyOptional({ example: 16.5, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  taxRate?: number;

  @ApiPropertyOptional({
    example: { primaryColor: '#ab3500', logoUrl: 'https://...' },
  })
  @IsOptional()
  @IsObject()
  branding?: Record<string, unknown>;
}

export class UpdateTenantDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customDomain?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  locale?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  taxRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  branding?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateBranchDto {
  @ApiProperty({ example: 'Area 3 Flagship' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({ example: 'Plot 42, Area 3, Lilongwe' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'Lilongwe' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: '+265991234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    example: { mon: '08:00-22:00', tue: '08:00-22:00' },
  })
  @IsOptional()
  @IsObject()
  operatingHours?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(200)
  deliveryRadiusKm?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateBranchDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  operatingHours?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(200)
  deliveryRadiusKm?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpsertMembershipDto {
  @ApiProperty({ format: 'uuid' })
  @IsString()
  userId!: string;

  @ApiProperty({
    example: 'manager',
    enum: ['owner', 'manager', 'kitchen_staff', 'front_desk', 'corporate_manager'],
  })
  @IsString()
  role!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  branchId?: string;
}

