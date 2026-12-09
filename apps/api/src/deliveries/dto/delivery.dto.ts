import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignDeliveryDto {
  @ApiProperty({ example: 'uuid-of-order' })
  @IsNotEmpty()
  @IsUUID()
  orderId: string;

  @ApiPropertyOptional({ example: 'uuid-of-rider-profile' })
  @IsOptional()
  @IsUUID()
  riderId?: string;

  @ApiPropertyOptional({ example: 1200 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  payoutAmount?: number;

  @ApiPropertyOptional({ example: 45 })
  @IsOptional()
  @IsInt()
  @Min(10)
  offerTtlSeconds?: number;

  @ApiPropertyOptional({ example: 'Ring bell at gate' })
  @IsOptional()
  @IsString()
  deliveryNotes?: string;
}

export class UpdateDeliveryStatusDto {
  @ApiProperty({ enum: ['at_pickup', 'picked_up', 'at_dropoff', 'completed'] })
  @IsNotEmpty()
  @IsIn(['at_pickup', 'picked_up', 'at_dropoff', 'completed'])
  status: 'at_pickup' | 'picked_up' | 'at_dropoff' | 'completed';

  @ApiPropertyOptional({ example: 'https://storage.example.com/proof/order-1.jpg' })
  @IsOptional()
  @IsString()
  dropoffPhotoUrl?: string;

  @ApiPropertyOptional({ example: 'Left with security guard' })
  @IsOptional()
  @IsString()
  deliveryNotes?: string;
}

export class UpdateRiderLocationDto {
  @ApiProperty({ example: -15.7861 })
  @IsNumber()
  latitude: number;

  @ApiProperty({ example: 35.0058 })
  @IsNumber()
  longitude: number;
}
