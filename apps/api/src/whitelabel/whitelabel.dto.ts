import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';

export class WhiteLabelBrandingDto {
  @ApiPropertyOptional({ example: 'https://cdn.example.com/logo.png' })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/favicon.ico' })
  @IsOptional()
  @IsString()
  faviconUrl?: string;

  @ApiPropertyOptional({ example: '#ab3500' })
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'primaryColor must be a 6-digit hex color' })
  primaryColor?: string;

  @ApiPropertyOptional({ example: '#006c4f' })
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'secondaryColor must be a 6-digit hex color' })
  secondaryColor?: string;

  @ApiPropertyOptional({ example: '#ff6b35' })
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'accentColor must be a 6-digit hex color' })
  accentColor?: string;

  @ApiPropertyOptional({ example: 'Plus Jakarta Sans' })
  @IsOptional()
  @IsString()
  fontHeading?: string;

  @ApiPropertyOptional({ example: 'Inter' })
  @IsOptional()
  @IsString()
  fontBody?: string;

  @ApiPropertyOptional({ example: '16px' })
  @IsOptional()
  @IsString()
  borderRadius?: string;

  @ApiPropertyOptional({ example: 'Mulanje Grill' })
  @IsOptional()
  @IsString()
  appName?: string;

  @ApiPropertyOptional({ example: 'Authentic Malawian cuisine delivered fast' })
  @IsOptional()
  @IsString()
  tagline?: string;

  @ApiPropertyOptional({ example: 'support@mulanjegrill.mw' })
  @IsOptional()
  @IsEmail()
  supportEmail?: string;

  @ApiPropertyOptional({ example: '+265991234567' })
  @IsOptional()
  @IsString()
  supportPhone?: string;
}

export class UpdateWhiteLabelDto {
  @ApiPropertyOptional({ example: 'order.mulanjegrill.mw' })
  @IsOptional()
  @IsString()
  customDomain?: string;

  @ApiPropertyOptional({ example: 'en', enum: ['en', 'ny'] })
  @IsOptional()
  @IsIn(['en', 'ny'])
  defaultLocale?: 'en' | 'ny';

  @ApiPropertyOptional({ example: ['en', 'ny'] })
  @IsOptional()
  @IsArray()
  @IsIn(['en', 'ny'], { each: true })
  supportedLocales?: Array<'en' | 'ny'>;

  @ApiPropertyOptional({ type: WhiteLabelBrandingDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => WhiteLabelBrandingDto)
  branding?: WhiteLabelBrandingDto;

  @ApiPropertyOptional({
    example: {
      orderConfirmed: {
        en: 'Your order {{orderNumber}} has been confirmed!',
        ny: 'Oda yanu {{orderNumber}} yavomerezedwa!',
      },
    },
  })
  @IsOptional()
  @IsObject()
  notificationTemplates?: Record<string, { en?: string; ny?: string }>;
}
