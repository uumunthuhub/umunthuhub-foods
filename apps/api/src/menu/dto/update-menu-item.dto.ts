import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class MenuItemCustomization {
  name: string;
  options: { name: string; price: number }[];
}

export class UpdateMenuItemDto {
  @ApiPropertyOptional({ example: 'Updated Item Name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: 'Updated description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 15.99 })
  @IsOptional()
  @IsNumber()
  price?: number;

  @ApiPropertyOptional({ example: 'https://example.com/updated.jpg' })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({
    example: [
      { name: 'Size', options: [{ name: 'Small', price: 0 }, { name: 'Large', price: 2 }] }
    ]
  })
  @IsOptional()
  @IsArray()
  customizations?: MenuItemCustomization[];
}
