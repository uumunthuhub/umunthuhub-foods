import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FinancialReportQueryDto {
  @ApiPropertyOptional({ example: '2026-11-01T00:00:00Z' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-01T23:59:59Z' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ example: 0.1, description: 'Commission rate (0 to 1)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  commissionRate?: number;
}

export class CreateSettlementDto {
  @ApiProperty({ example: '2026-11-01T00:00:00Z' })
  @IsNotEmpty()
  @IsDateString()
  periodStart: string;

  @ApiProperty({ example: '2026-11-30T23:59:59Z' })
  @IsNotEmpty()
  @IsDateString()
  periodEnd: string;

  @ApiPropertyOptional({ example: 0.1 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  commissionRate?: number;
}

export class MarkSettlementPaidDto {
  @ApiProperty({ example: 'BANK-TRF-2026-8841' })
  @IsNotEmpty()
  @IsString()
  reference: string;
}
