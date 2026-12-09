import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { UpdateCustomerProfileDto, CreateAddressDto, UpdateAddressDto } from './dto/customer.dto.js';

export interface CustomerProfile {
  id: string;
  userId: string;
  preferredLocale: string;
  dietaryFlags: string[];
  defaultAddressId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Address {
  id: string;
  profileId: string;
  label: string;
  recipientName: string | null;
  phone: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class CustomersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  // ── Profile ──────────────────────────────────────────────────────────────

  async getOrCreateProfile(userId: string): Promise<CustomerProfile> {
    let profile = await this.prisma.customerProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      profile = await this.prisma.customerProfile.create({
        data: { userId },
      });
    }

    return this.mapToProfile(profile);
  }

  async updateProfile(userId: string, dto: UpdateCustomerProfileDto): Promise<CustomerProfile> {
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId },
      create: {
        userId,
        ...(dto.preferredLocale !== undefined && { preferredLocale: dto.preferredLocale }),
        ...(dto.dietaryFlags !== undefined && {
          dietaryFlags: dto.dietaryFlags as unknown as Prisma.InputJsonValue,
        }),
      },
      update: {
        ...(dto.preferredLocale !== undefined && { preferredLocale: dto.preferredLocale }),
        ...(dto.dietaryFlags !== undefined && {
          dietaryFlags: dto.dietaryFlags as unknown as Prisma.InputJsonValue,
        }),
      },
    });

    return this.mapToProfile(profile);
  }

  // ── Addresses ─────────────────────────────────────────────────────────────

  async listAddresses(userId: string): Promise<Address[]> {
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId } });
    if (!profile) return [];

    const addresses = await this.prisma.address.findMany({
      where: { profileId: profile.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });

    return addresses.map(this.mapToAddress);
  }

  async createAddress(userId: string, dto: CreateAddressDto): Promise<Address> {
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });

    // If new address is default, unset others first
    if (dto.isDefault) {
      await this.prisma.address.updateMany({
        where: { profileId: profile.id },
        data: { isDefault: false },
      });
    }

    const address = await this.prisma.address.create({
      data: {
        profileId: profile.id,
        label: dto.label ?? 'home',
        recipientName: dto.recipientName,
        phone: dto.phone,
        addressLine1: dto.addressLine1,
        addressLine2: dto.addressLine2,
        city: dto.city,
        country: dto.country ?? 'MW',
        latitude: dto.latitude,
        longitude: dto.longitude,
        isDefault: dto.isDefault ?? false,
      },
    });

    // Set defaultAddressId on profile if first address or isDefault requested
    if (dto.isDefault || !(await this.prisma.address.count({ where: { profileId: profile.id, NOT: { id: address.id } } }))) {
      await this.prisma.customerProfile.update({
        where: { id: profile.id },
        data: { defaultAddressId: address.id },
      });
    }

    return this.mapToAddress(address);
  }

  async updateAddress(userId: string, addressId: string, dto: UpdateAddressDto): Promise<Address> {
    await this.assertOwnsAddress(userId, addressId);

    const profile = await this.prisma.customerProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Customer profile not found');

    if (dto.isDefault) {
      await this.prisma.address.updateMany({
        where: { profileId: profile.id },
        data: { isDefault: false },
      });
    }

    const address = await this.prisma.address.update({
      where: { id: addressId },
      data: {
        ...(dto.label !== undefined && { label: dto.label }),
        ...(dto.recipientName !== undefined && { recipientName: dto.recipientName }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.addressLine1 !== undefined && { addressLine1: dto.addressLine1 }),
        ...(dto.addressLine2 !== undefined && { addressLine2: dto.addressLine2 }),
        ...(dto.city !== undefined && { city: dto.city }),
        ...(dto.country !== undefined && { country: dto.country }),
        ...(dto.latitude !== undefined && { latitude: dto.latitude }),
        ...(dto.longitude !== undefined && { longitude: dto.longitude }),
        ...(dto.isDefault !== undefined && { isDefault: dto.isDefault }),
      },
    });

    if (dto.isDefault) {
      await this.prisma.customerProfile.update({
        where: { id: profile.id },
        data: { defaultAddressId: addressId },
      });
    }

    return this.mapToAddress(address);
  }

  async deleteAddress(userId: string, addressId: string): Promise<void> {
    await this.assertOwnsAddress(userId, addressId);

    await this.prisma.address.delete({ where: { id: addressId } });

    // Clear defaultAddressId from profile if it was this address
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId } });
    if (profile?.defaultAddressId === addressId) {
      const next = await this.prisma.address.findFirst({
        where: { profileId: profile.id },
        orderBy: { createdAt: 'asc' },
      });
      await this.prisma.customerProfile.update({
        where: { id: profile.id },
        data: { defaultAddressId: next?.id ?? null },
      });
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private async assertOwnsAddress(userId: string, addressId: string): Promise<void> {
    const address = await this.prisma.address.findUnique({
      where: { id: addressId },
      include: { profile: true },
    });

    if (!address) throw new NotFoundException(`Address ${addressId} not found`);
    if (address.profile.userId !== userId) {
      throw new ForbiddenException('Access to address denied');
    }
  }

  private mapToProfile(p: {
    id: string;
    userId: string;
    preferredLocale: string;
    dietaryFlags: any;
    defaultAddressId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): CustomerProfile {
    return {
      id: p.id,
      userId: p.userId,
      preferredLocale: p.preferredLocale,
      dietaryFlags: (p.dietaryFlags as string[]) ?? [],
      defaultAddressId: p.defaultAddressId,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  }

  private mapToAddress(a: {
    id: string;
    profileId: string;
    label: string;
    recipientName: string | null;
    phone: string | null;
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    country: string;
    latitude: number | null;
    longitude: number | null;
    isDefault: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): Address {
    return {
      id: a.id,
      profileId: a.profileId,
      label: a.label,
      recipientName: a.recipientName,
      phone: a.phone,
      addressLine1: a.addressLine1,
      addressLine2: a.addressLine2,
      city: a.city,
      country: a.country,
      latitude: a.latitude,
      longitude: a.longitude,
      isDefault: a.isDefault,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    };
  }
}

