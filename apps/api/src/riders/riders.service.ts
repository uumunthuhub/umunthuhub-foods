import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  RegisterRiderDto,
  RiderShiftNoteDto,
  UpdateRiderAvailabilityDto,
  VerifyRiderDto,
} from './dto/rider.dto.js';

@Injectable()
export class RidersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async registerOrUpdateProfile(userId: string, dto: RegisterRiderDto) {
    const existing = await this.prisma.riderProfile.findUnique({
      where: { userId },
    });

    const docs = (dto.documents ?? []) as unknown as Prisma.InputJsonValue;
    const profile = existing
      ? await this.prisma.riderProfile.update({
          where: { userId },
          data: {
            fullName: dto.fullName,
            phone: dto.phone,
            vehicleType: dto.vehicleType,
            vehiclePlate: dto.vehiclePlate ?? existing.vehiclePlate,
            nationalId: dto.nationalId ?? existing.nationalId,
            licenseNumber: dto.licenseNumber ?? existing.licenseNumber,
            ...(dto.documents !== undefined && { documents: docs }),
          },
        })
      : await this.prisma.riderProfile.create({
          data: {
            userId,
            fullName: dto.fullName,
            phone: dto.phone,
            vehicleType: dto.vehicleType,
            vehiclePlate: dto.vehiclePlate ?? null,
            nationalId: dto.nationalId ?? null,
            licenseNumber: dto.licenseNumber ?? null,
            documents: docs,
            verificationStatus: 'pending',
            availabilityStatus: 'offline',
          },
        });

    await this.auditService?.log({
      actorId: userId,
      action: 'rider.profile.registered',
      entityType: 'rider_profile',
      entityId: profile.id,
      metadata: {
        vehicleType: profile.vehicleType,
        verificationStatus: profile.verificationStatus,
      },
    });

    return profile;
  }

  async getMyProfile(userId: string) {
    const profile = await this.prisma.riderProfile.findUnique({
      where: { userId },
    });
    if (!profile) {
      throw new NotFoundException('Rider profile not found');
    }
    return profile;
  }

  async setAvailability(userId: string, dto: UpdateRiderAvailabilityDto) {
    const profile = await this.getMyProfile(userId);
    if (
      dto.availabilityStatus !== 'offline' &&
      profile.verificationStatus !== 'approved'
    ) {
      throw new BadRequestException(
        `Rider must be approved before going ${dto.availabilityStatus} (current: ${profile.verificationStatus})`,
      );
    }

    return this.prisma.riderProfile.update({
      where: { id: profile.id },
      data: {
        availabilityStatus: dto.availabilityStatus,
        ...(dto.currentLatitude !== undefined && {
          currentLatitude: dto.currentLatitude,
        }),
        ...(dto.currentLongitude !== undefined && {
          currentLongitude: dto.currentLongitude,
        }),
      },
    });
  }

  async listRiders(filters?: {
    verificationStatus?: string;
    availabilityStatus?: string;
  }) {
    return this.prisma.riderProfile.findMany({
      where: {
        ...(filters?.verificationStatus
          ? { verificationStatus: filters.verificationStatus }
          : {}),
        ...(filters?.availabilityStatus
          ? { availabilityStatus: filters.availabilityStatus }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async verifyRider(riderId: string, adminId: string, dto: VerifyRiderDto) {
    const profile = await this.prisma.riderProfile.findUnique({
      where: { id: riderId },
    });
    if (!profile) {
      throw new NotFoundException(`Rider ${riderId} not found`);
    }

    const updated = await this.prisma.riderProfile.update({
      where: { id: riderId },
      data: {
        verificationStatus: dto.verificationStatus,
        rejectionReason:
          dto.verificationStatus === 'approved'
            ? null
            : (dto.rejectionReason ?? null),
        ...(dto.verificationStatus !== 'approved' && {
          availabilityStatus: 'offline',
        }),
      },
    });

    await this.auditService?.log({
      actorId: adminId,
      action: 'rider.verification.updated',
      entityType: 'rider_profile',
      entityId: riderId,
      metadata: {
        verificationStatus: dto.verificationStatus,
        rejectionReason: dto.rejectionReason,
      },
    });

    return updated;
  }

  async startShift(userId: string, dto: RiderShiftNoteDto) {
    const profile = await this.getMyProfile(userId);
    if (profile.verificationStatus !== 'approved') {
      throw new BadRequestException(
        'Rider must be verified and approved before starting a shift',
      );
    }

    const activeShift = await this.prisma.riderShift.findFirst({
      where: { riderId: profile.id, status: 'active' },
    });
    if (activeShift) {
      throw new BadRequestException('Rider already has an active shift');
    }

    const shift = await this.prisma.riderShift.create({
      data: {
        riderId: profile.id,
        status: 'active',
        notes: dto.notes ?? null,
      },
    });

    await this.prisma.riderProfile.update({
      where: { id: profile.id },
      data: { availabilityStatus: 'available' },
    });

    await this.auditService?.log({
      actorId: userId,
      action: 'rider.shift.started',
      entityType: 'rider_shift',
      entityId: shift.id,
      metadata: { riderId: profile.id },
    });

    return shift;
  }

  async endShift(userId: string, shiftId: string, dto: RiderShiftNoteDto) {
    const profile = await this.getMyProfile(userId);
    const shift = await this.prisma.riderShift.findUnique({
      where: { id: shiftId },
    });
    if (!shift || shift.riderId !== profile.id) {
      throw new NotFoundException(`Shift ${shiftId} not found`);
    }
    if (shift.status !== 'active') {
      throw new BadRequestException('Shift is already completed');
    }

    const updated = await this.prisma.riderShift.update({
      where: { id: shift.id },
      data: {
        status: 'completed',
        endedAt: new Date(),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    });

    await this.prisma.riderProfile.update({
      where: { id: profile.id },
      data: { availabilityStatus: 'offline' },
    });

    await this.auditService?.log({
      actorId: userId,
      action: 'rider.shift.ended',
      entityType: 'rider_shift',
      entityId: shift.id,
      metadata: {
        riderId: profile.id,
        deliveriesCompleted: updated.deliveriesCompleted,
        earningsTotal: updated.earningsTotal,
      },
    });

    return updated;
  }

  async getEarningsHistory(userId: string) {
    const profile = await this.getMyProfile(userId);
    const shifts = await this.prisma.riderShift.findMany({
      where: { riderId: profile.id },
      orderBy: { startedAt: 'desc' },
    });

    const totalEarnings = shifts.reduce(
      (sum, s) => sum + Number(s.earningsTotal),
      0,
    );
    const totalDeliveries = shifts.reduce(
      (sum, s) => sum + Number(s.deliveriesCompleted),
      0,
    );

    return {
      riderId: profile.id,
      currency: shifts[0]?.currency ?? 'MWK',
      totalEarnings: Math.round(totalEarnings * 100) / 100,
      totalDeliveries,
      shiftsCount: shifts.length,
      shifts,
    };
  }
}
