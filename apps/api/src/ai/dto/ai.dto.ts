import {
  IsArray,
  IsBoolean,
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

export class GenerateAiDto {
  @ApiProperty({ example: 'restaurant.assistant' })
  @IsNotEmpty()
  @IsString()
  promptKey: string;

  @ApiProperty({ example: 'Summarize our top selling dishes this week.' })
  @IsNotEmpty()
  @IsString()
  userPrompt: string;

  @ApiPropertyOptional({ example: 'gemini-2.5-flash' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  requireJson?: boolean;
}

export class UpsertPromptVersionDto {
  @ApiProperty({ example: 'restaurant.assistant' })
  @IsNotEmpty()
  @IsString()
  key: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  version: number;

  @ApiProperty({ example: 'You are FoodOps Copilot for Umunthuhub Foods.' })
  @IsNotEmpty()
  @IsString()
  systemPrompt: string;

  @ApiPropertyOptional({ example: 'gemini-2.5-flash' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AskRestaurantAssistantDto {
  @ApiProperty({ example: 'How did our sales perform this week and what is low in stock?' })
  @IsNotEmpty()
  @IsString()
  question: string;

  @ApiPropertyOptional({ example: 7, default: 7 })
  @IsOptional()
  @IsInt()
  @Min(1)
  days?: number;
}

export class GenerateMenuCopyDto {
  @ApiProperty({ example: 'Chargrilled Chambo & Nsima' })
  @IsNotEmpty()
  @IsString()
  itemName: string;

  @ApiPropertyOptional({ example: ['Lake Malawi Chambo', 'Maize meal', 'Tomato relish'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ingredients?: string[];

  @ApiPropertyOptional({ example: ['Fish'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  declaredAllergens?: string[];

  @ApiPropertyOptional({ example: 6500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ example: 'Malawian' })
  @IsOptional()
  @IsString()
  cuisine?: string;

  @ApiPropertyOptional({ enum: ['warm', 'concise', 'upscale'], default: 'warm' })
  @IsOptional()
  @IsIn(['warm', 'concise', 'upscale'])
  tone?: 'warm' | 'concise' | 'upscale';
}

export class CustomerAssistantDto {
  @ApiProperty({ example: 'What is the status of my order and payment?' })
  @IsNotEmpty()
  @IsString()
  question: string;

  @ApiPropertyOptional({ example: 'uuid-of-order' })
  @IsOptional()
  @IsUUID()
  orderId?: string;

  @ApiPropertyOptional({ example: 'uuid-of-restaurant' })
  @IsOptional()
  @IsUUID()
  restaurantId?: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Explicit customer confirmation required to execute cancellation',
  })
  @IsOptional()
  @IsBoolean()
  confirmCancel?: boolean;
}

export class SearchRecommendationsDto {
  @ApiProperty({ example: 'spicy grilled chicken under 6000' })
  @IsNotEmpty()
  @IsString()
  query: string;

  @ApiPropertyOptional({ example: 6000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxBudget?: number;

  @ApiPropertyOptional({ example: ['spicy', 'gluten_free'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dietaryFlags?: string[];

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  limit?: number;
}
