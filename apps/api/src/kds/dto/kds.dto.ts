import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StationRouteDto {
  @ApiProperty({ example: 'grill' })
  @IsNotEmpty()
  @IsString()
  station: string;

  @ApiPropertyOptional({ example: ['uuid-of-order-item'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  itemIds?: string[];
}

export class CreateKdsTicketsDto {
  @ApiProperty({ example: 'uuid-of-order' })
  @IsNotEmpty()
  @IsUUID()
  orderId: string;

  @ApiPropertyOptional({ type: [StationRouteDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StationRouteDto)
  stations?: StationRouteDto[];

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  priority?: number;

  @ApiPropertyOptional({ example: 'Allergy: no peanuts' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateKdsTicketStatusDto {
  @ApiProperty({ enum: ['in_progress', 'ready', 'bumped', 'cancelled'] })
  @IsNotEmpty()
  @IsIn(['in_progress', 'ready', 'bumped', 'cancelled'])
  status: 'in_progress' | 'ready' | 'bumped' | 'cancelled';
}
