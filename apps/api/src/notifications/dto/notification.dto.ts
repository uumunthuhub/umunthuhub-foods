import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const NOTIFICATION_CHANNELS = ['push', 'email', 'sms', 'whatsapp'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export class SendNotificationDto {
  @ApiProperty({ enum: NOTIFICATION_CHANNELS })
  @IsNotEmpty()
  @IsIn(NOTIFICATION_CHANNELS)
  channel: NotificationChannel;

  @ApiProperty({ example: 'order.status.updated' })
  @IsNotEmpty()
  @IsString()
  templateKey: string;

  @ApiPropertyOptional({ example: 'uuid-of-recipient-user' })
  @IsOptional()
  @IsUUID()
  recipientId?: string;

  @ApiPropertyOptional({ example: '+265999123456' })
  @IsOptional()
  @IsString()
  recipientAddress?: string;

  @ApiPropertyOptional({ example: 'Your order is on the way!' })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiProperty({ example: 'Rider Chimwemwe has picked up your order.' })
  @IsNotEmpty()
  @IsString()
  body: string;

  @ApiPropertyOptional({ example: { orderId: 'uuid-of-order' } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
