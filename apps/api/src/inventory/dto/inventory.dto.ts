import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateIngredientDto {
  @ApiProperty({ example: 'Tomatoes' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'ING-TOM-01' })
  @IsOptional()
  @IsString()
  sku?: string;

  @ApiPropertyOptional({ example: 'uuid-of-branch' })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiProperty({ enum: ['kg', 'g', 'l', 'ml', 'pcs', 'box'], default: 'kg' })
  @IsNotEmpty()
  @IsIn(['kg', 'g', 'l', 'ml', 'pcs', 'box'])
  unit: 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'box';

  @ApiPropertyOptional({ example: 25 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  currentStock?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  reorderThreshold?: number;

  @ApiPropertyOptional({ example: 1800 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitCost?: number;
}

export class UpdateIngredientDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sku?: string;

  @ApiPropertyOptional({ enum: ['kg', 'g', 'l', 'ml', 'pcs', 'box'] })
  @IsOptional()
  @IsIn(['kg', 'g', 'l', 'ml', 'pcs', 'box'])
  unit?: 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'box';

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  reorderThreshold?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitCost?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AdjustStockDto {
  @ApiProperty({ example: 10, description: 'Positive to add, negative to subtract' })
  @IsNumber()
  quantityDelta: number;

  @ApiProperty({ enum: ['adjustment', 'restock'] })
  @IsNotEmpty()
  @IsIn(['adjustment', 'restock'])
  type: 'adjustment' | 'restock';

  @ApiPropertyOptional({ example: 'Weekly market restock' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class RecordWastageDto {
  @ApiProperty({ example: 2.5 })
  @IsNumber()
  @Min(0.001)
  quantity: number;

  @ApiProperty({ example: 'Spoiled produce' })
  @IsNotEmpty()
  @IsString()
  reason: string;
}

export class UpsertRecipeItemDto {
  @ApiProperty({ example: 'uuid-of-menu-item' })
  @IsNotEmpty()
  @IsUUID()
  menuItemId: string;

  @ApiProperty({ example: 'uuid-of-ingredient' })
  @IsNotEmpty()
  @IsUUID()
  ingredientId: string;

  @ApiProperty({ example: 0.25 })
  @IsNumber()
  @Min(0.0001)
  quantityPerUnit: number;

  @ApiPropertyOptional({ example: 'Extra Cheese' })
  @IsOptional()
  @IsString()
  modifierName?: string;
}

export class CreateIngredientBatchDto {
  @ApiProperty({ example: 'uuid-of-ingredient' })
  @IsNotEmpty()
  @IsUUID()
  ingredientId: string;

  @ApiProperty({ example: 'BATCH-2026-12-A' })
  @IsNotEmpty()
  @IsString()
  batchCode: string;

  @ApiProperty({ example: 15 })
  @IsNumber()
  @Min(0.001)
  quantity: number;

  @ApiPropertyOptional({ example: '2026-12-15T00:00:00Z' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
