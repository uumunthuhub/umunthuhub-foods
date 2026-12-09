import {
  IsArray,
  IsIn,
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
import { OrderItemDto } from '../../orders/dto/order.dto.js';

export class OpenPosShiftDto {
  @ApiPropertyOptional({ example: 'uuid-of-branch' })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiProperty({ example: 50000 })
  @IsNumber()
  @Min(0)
  openingFloat: number;

  @ApiPropertyOptional({ example: 'Morning register #1' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ClosePosShiftDto {
  @ApiProperty({ example: 145000 })
  @IsNumber()
  @Min(0)
  countedCash: number;

  @ApiPropertyOptional({ example: 'End of day count verified' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreatePosOrderDto {
  @ApiProperty({ example: 'uuid-of-restaurant' })
  @IsNotEmpty()
  @IsUUID()
  restaurantId: string;

  @ApiPropertyOptional({ example: 'uuid-of-branch' })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiProperty({ enum: ['walk_in', 'collection'] })
  @IsNotEmpty()
  @IsIn(['walk_in', 'collection'])
  orderType: 'walk_in' | 'collection';

  @ApiPropertyOptional({ example: 'T-04' })
  @IsOptional()
  @IsString()
  tableNumber?: string;

  @ApiProperty({ type: [OrderItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];

  @ApiProperty({ enum: ['cash', 'card', 'mobile_money', 'paychangu'] })
  @IsNotEmpty()
  @IsIn(['cash', 'card', 'mobile_money', 'paychangu'])
  paymentMethod: 'cash' | 'card' | 'mobile_money' | 'paychangu';

  @ApiPropertyOptional({ example: 'Walk-in Guest' })
  @IsOptional()
  @IsString()
  customerName?: string;

  @ApiPropertyOptional({ example: 'No onions' })
  @IsOptional()
  @IsString()
  notes?: string;
}
