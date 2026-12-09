import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSupplierDto {
  @ApiProperty({ example: 'Lilongwe Fresh Farms Ltd' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Kondwani Phiri' })
  @IsOptional()
  @IsString()
  contactName?: string;

  @ApiPropertyOptional({ example: 'orders@freshfarms.mw' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '+265888123456' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'Area 29, Lilongwe' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'Net 14' })
  @IsOptional()
  @IsString()
  paymentTerms?: string;
}

export class UpdateSupplierDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentTerms?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class PurchaseOrderItemDto {
  @ApiProperty({ example: 'uuid-of-ingredient' })
  @IsNotEmpty()
  @IsUUID()
  ingredientId: string;

  @ApiProperty({ example: 50 })
  @IsNumber()
  @Min(0.001)
  quantityOrdered: number;

  @ApiProperty({ example: 1500 })
  @IsNumber()
  @Min(0)
  unitCost: number;
}

export class CreatePurchaseOrderDto {
  @ApiProperty({ example: 'uuid-of-supplier' })
  @IsNotEmpty()
  @IsUUID()
  supplierId: string;

  @ApiPropertyOptional({ example: 'uuid-of-branch' })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ example: '2026-12-05T10:00:00Z' })
  @IsOptional()
  @IsDateString()
  expectedAt?: string;

  @ApiPropertyOptional({ example: 'Deliver to back kitchen gate' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ type: [PurchaseOrderItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemDto)
  items: PurchaseOrderItemDto[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  submitImmediately?: boolean;
}

export class ReceiveGoodsItemDto {
  @ApiProperty({ example: 'uuid-of-po-item' })
  @IsNotEmpty()
  @IsUUID()
  itemId: string;

  @ApiProperty({ example: 50 })
  @IsNumber()
  @Min(0.001)
  quantityReceived: number;

  @ApiPropertyOptional({ example: 'BATCH-2026-12-B' })
  @IsOptional()
  @IsString()
  batchCode?: string;

  @ApiPropertyOptional({ example: '2026-12-20T00:00:00Z' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}

export class ReceiveGoodsDto {
  @ApiProperty({ type: [ReceiveGoodsItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiveGoodsItemDto)
  items: ReceiveGoodsItemDto[];

  @ApiPropertyOptional({ example: 'All crates inspected and weighed' })
  @IsOptional()
  @IsString()
  notes?: string;
}
