import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OperationalReportQueryDto {
  @ApiPropertyOptional({ example: '2026-11-01T00:00:00Z' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-01T23:59:59Z' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class CreateWebhookSubscriptionDto {
  @ApiProperty({ example: 'POS Sync Webhook' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiProperty({ example: 'https://partner.example.com/webhooks/umunthuhub' })
  @IsNotEmpty()
  @IsUrl({ require_tld: false })
  url: string;

  @ApiProperty({ example: ['order.created', 'order.delivered', 'payment.captured'] })
  @IsArray()
  @IsString({ each: true })
  events: string[];

  @ApiPropertyOptional({ description: 'Optional signing secret; auto-generated if omitted' })
  @IsOptional()
  @IsString()
  secret?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateWebhookSubscriptionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false })
  url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  events?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class DispatchWebhookDto {
  @ApiProperty({ example: 'order.created' })
  @IsNotEmpty()
  @IsString()
  event: string;

  @ApiProperty({ example: { orderId: 'uuid-of-order', totalAmount: 5500 } })
  @IsObject()
  payload: Record<string, unknown>;
}
