import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertBranchMenuOverrideDto {
  @ApiProperty({ example: 'uuid-of-branch' })
  @IsNotEmpty()
  @IsUUID()
  branchId: string;

  @ApiProperty({ example: 'uuid-of-menu-item' })
  @IsNotEmpty()
  @IsUUID()
  menuItemId: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  isAvailable: boolean;

  @ApiPropertyOptional({ example: 5500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceOverride?: number;
}

export class CreateStockTransferDto {
  @ApiProperty({ example: 'uuid-of-source-branch' })
  @IsNotEmpty()
  @IsUUID()
  fromBranchId: string;

  @ApiProperty({ example: 'uuid-of-destination-branch' })
  @IsNotEmpty()
  @IsUUID()
  toBranchId: string;

  @ApiProperty({ example: 'uuid-of-ingredient' })
  @IsNotEmpty()
  @IsUUID()
  ingredientId: string;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0.001)
  quantity: number;

  @ApiPropertyOptional({ example: 'Weekend rush stock balancing' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CompleteStockTransferDto {
  @ApiPropertyOptional({ example: 'Received at destination branch' })
  @IsOptional()
  @IsString()
  notes?: string;
}
