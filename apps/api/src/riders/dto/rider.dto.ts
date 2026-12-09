import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RiderDocumentDto {
  @ApiProperty({ example: 'national_id' })
  @IsNotEmpty()
  @IsString()
  type: string;

  @ApiProperty({ example: 'https://storage.example.com/docs/id-front.jpg' })
  @IsNotEmpty()
  @IsString()
  url: string;
}

export class RegisterRiderDto {
  @ApiProperty({ example: 'Chimwemwe Banda' })
  @IsNotEmpty()
  @IsString()
  fullName: string;

  @ApiProperty({ example: '+265999123456' })
  @IsNotEmpty()
  @IsString()
  phone: string;

  @ApiProperty({ enum: ['bicycle', 'motorcycle', 'car', 'van'] })
  @IsNotEmpty()
  @IsIn(['bicycle', 'motorcycle', 'car', 'van'])
  vehicleType: 'bicycle' | 'motorcycle' | 'car' | 'van';

  @ApiPropertyOptional({ example: 'BT 4821' })
  @IsOptional()
  @IsString()
  vehiclePlate?: string;

  @ApiPropertyOptional({ example: 'MW-ID-987654' })
  @IsOptional()
  @IsString()
  nationalId?: string;

  @ApiPropertyOptional({ example: 'DL-2026-1122' })
  @IsOptional()
  @IsString()
  licenseNumber?: string;

  @ApiPropertyOptional({ type: [RiderDocumentDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RiderDocumentDto)
  documents?: RiderDocumentDto[];
}

export class UpdateRiderAvailabilityDto {
  @ApiProperty({ enum: ['offline', 'available', 'on_delivery'] })
  @IsNotEmpty()
  @IsIn(['offline', 'available', 'on_delivery'])
  availabilityStatus: 'offline' | 'available' | 'on_delivery';

  @ApiPropertyOptional({ example: -15.7861 })
  @IsOptional()
  @IsNumber()
  currentLatitude?: number;

  @ApiPropertyOptional({ example: 35.0058 })
  @IsOptional()
  @IsNumber()
  currentLongitude?: number;
}

export class VerifyRiderDto {
  @ApiProperty({ enum: ['approved', 'rejected', 'suspended'] })
  @IsNotEmpty()
  @IsIn(['approved', 'rejected', 'suspended'])
  verificationStatus: 'approved' | 'rejected' | 'suspended';

  @ApiPropertyOptional({ example: 'Driver license expired' })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

export class RiderShiftNoteDto {
  @ApiPropertyOptional({ example: 'Evening shift in Blantyre CBD' })
  @IsOptional()
  @IsString()
  notes?: string;
}
