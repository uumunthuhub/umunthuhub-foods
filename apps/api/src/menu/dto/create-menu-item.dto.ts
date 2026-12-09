import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MenuItemCustomization {
  name: string;
  options: { name: string; price: number }[];
}

export class CreateMenuItemDto {
  @ApiProperty({ example: 'uuid-of-category' })
  @IsNotEmpty()
  @IsUUID()
  categoryId: string;

  @ApiProperty({ example: 'uuid-of-restaurant' })
  @IsNotEmpty()
  @IsUUID()
  restaurantId: string;

  @ApiPropertyOptional({ example: 'uuid-of-tenant' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiProperty({ example: 'Classic Cheeseburger' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Juicy beef patty with cheese' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 12.99 })
  @IsNotEmpty()
  @IsNumber()
  price: number;

  @ApiPropertyOptional({ example: 'https://example.com/burger.jpg' })
  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({
    example: [
      { name: 'Size', options: [{ name: 'Small', price: 0 }, { name: 'Large', price: 2 }] }
    ],
    default: []
  })
  @IsOptional()
  @IsArray()
  customizations?: MenuItemCustomization[];
}
