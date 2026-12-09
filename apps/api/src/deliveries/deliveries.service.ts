import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  MessageEvent,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  AssignDeliveryDto,
  UpdateDeliveryStatusDto,
  UpdateRiderLocationDto,
} from './dto/delivery.dto.js';

export interface TrackingEvent {
  type: 'status' | 'location';
  orderId: string;
  jobId: string;
  status: string;
  latitude?: number | null;
  longitude?: number | null;
  timestamp: string;
}

const VALID_JOB_TRANSITIONS: Record<string, string[]> = {
  accepted: ['at_pickup', 'picked_up'],
  at_pickup: ['picked_up'],
  picked_up: ['at_dropoff', 'completed'],
  at_dropoff: ['completed'],
};

@Injectable()
export class DeliveriesService {
  private readonly trackingEvents$ = new Subject<TrackingEvent>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async assignJob(tenantId: string, actorId: string, dto: AssignDeliveryDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
    });
    if (!order || order.tenantId !== tenantId) {
      throw new NotFoundException(`Order ${dto.orderId} not found in this tenant`);
    }

    let targetRiderId: string | null = null;
    if (dto.riderId) {
      const rider = await this.prisma.riderProfile.findUnique({
        where: { id: dto.riderId },
      });
      if (!rider || rider.verificationStatus !== 'approved') {
        throw new BadRequestException('Selected rider is not approved for deliveries');
      }
      targetRiderId = rider.id;
    } else {
      const available = await this.prisma.riderProfile.findFirst({
        where: { verificationStatus: 'approved', availabilityStatus: 'available' },
        orderBy: { rating: 'desc' },
      });
      targetRiderId = available?.id ?? null;
    }

    const ttlMs = (dto.offerTtlSeconds ?? 45) * 1000;
    const offerExpiresAt = new Date(Date.now() + ttlMs);
    const payoutAmount = dto.payoutAmount ?? Number(order.deliveryFee ?? 0);

    const job = await this.prisma.deliveryJob.create({
      data: {
        tenantId,
        orderId: order.id,
        riderId: targetRiderId,
        status: 'offered',
        payoutAmount,
        currency: order.currency ?? 'MWK',
        offerExpiresAt,
        deliveryNotes: dto.deliveryNotes ?? order.notes ?? null,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'delivery.job.offered',
      entityType: 'delivery_job',
      entityId: job.id,
      metadata: { orderId: order.id, riderId: targetRiderId, payoutAmount },
    });

    this.emitEvent({
      type: 'status',
      orderId: job.orderId,
      jobId: job.id,
      status: job.status,
      timestamp: new Date().toISOString(),
    });

    return job;
  }

  async listMyJobs(userId: string) {
    const rider = await this.getRiderForUser(userId);
    return this.prisma.deliveryJob.findMany({
      where: { riderId: rider.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  async acceptJob(jobId: string, userId: string) {
    const rider = await this.getRiderForUser(userId);
    if (rider.verificationStatus !== 'approved') {
      throw new ForbiddenException('Rider must be approved to accept jobs');
    }

    const job = await this.prisma.deliveryJob.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException(`Delivery job ${jobId} not found`);
    }
    if (job.status !== 'offered') {
      throw new BadRequestException(`Cannot accept job in "${job.status}" status`);
    }
    if (job.riderId && job.riderId !== rider.id) {
      throw new ForbiddenException('Delivery job is offered to another rider');
    }
    if (job.offerExpiresAt && job.offerExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Delivery job offer has expired');
    }

    const updated = await this.prisma.deliveryJob.update({
      where: { id: job.id },
      data: {
        riderId: rider.id,
        status: 'accepted',
        acceptedAt: new Date(),
      },
    });

    await this.prisma.riderProfile.update({
      where: { id: rider.id },
      data: { availabilityStatus: 'on_delivery' },
    });

    await this.auditService?.log({
      tenantId: job.tenantId,
      actorId: userId,
      action: 'delivery.job.accepted',
      entityType: 'delivery_job',
      entityId: job.id,
      metadata: { orderId: job.orderId, riderId: rider.id },
    });

    this.emitEvent({
      type: 'status',
      orderId: updated.orderId,
      jobId: updated.id,
      status: updated.status,
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  async declineJob(jobId: string, userId: string) {
    const rider = await this.getRiderForUser(userId);
    const job = await this.prisma.deliveryJob.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException(`Delivery job ${jobId} not found`);
    }
    if (job.riderId !== rider.id) {
      throw new ForbiddenException('Cannot decline a job not assigned to you');
    }
    if (job.status !== 'offered') {
      throw new BadRequestException(`Cannot decline job in "${job.status}" status`);
    }

    const updated = await this.prisma.deliveryJob.update({
      where: { id: job.id },
      data: { status: 'declined' },
    });

    this.emitEvent({
      type: 'status',
      orderId: updated.orderId,
      jobId: updated.id,
      status: updated.status,
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  async updateJobStatus(
    jobId: string,
    userId: string,
    dto: UpdateDeliveryStatusDto,
  ) {
    const rider = await this.getRiderForUser(userId);
    const job = await this.prisma.deliveryJob.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException(`Delivery job ${jobId} not found`);
    }
    if (job.riderId !== rider.id) {
      throw new ForbiddenException('Cannot update a job not assigned to you');
    }

    const allowed = VALID_JOB_TRANSITIONS[job.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition delivery job from "${job.status}" to "${dto.status}"`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.deliveryJob.update({
      where: { id: job.id },
      data: {
        status: dto.status,
        ...(dto.status === 'picked_up' && { pickedUpAt: now }),
        ...(dto.status === 'completed' && {
          completedAt: now,
          ...(dto.dropoffPhotoUrl && { dropoffPhotoUrl: dto.dropoffPhotoUrl }),
        }),
        ...(dto.deliveryNotes !== undefined && {
          deliveryNotes: dto.deliveryNotes,
        }),
      },
    });

    if (dto.status === 'picked_up') {
      await this.prisma.order.update({
        where: { id: job.orderId },
        data: { status: 'picked_up' },
      });
    } else if (dto.status === 'completed') {
      await this.prisma.order.update({
        where: { id: job.orderId },
        data: { status: 'delivered', completedAt: now },
      });
      await this.prisma.riderProfile.update({
        where: { id: rider.id },
        data: {
          availabilityStatus: 'available',
          totalDeliveries: { increment: 1 },
        },
      });
      const activeShift = await this.prisma.riderShift.findFirst({
        where: { riderId: rider.id, status: 'active' },
      });
      if (activeShift) {
        await this.prisma.riderShift.update({
          where: { id: activeShift.id },
          data: {
            deliveriesCompleted: { increment: 1 },
            earningsTotal: { increment: job.payoutAmount },
          },
        });
      }
      await this.auditService?.log({
        tenantId: job.tenantId,
        actorId: userId,
        action: 'delivery.job.completed',
        entityType: 'delivery_job',
        entityId: job.id,
        metadata: { orderId: job.orderId, payoutAmount: job.payoutAmount },
      });
    }

    this.emitEvent({
      type: 'status',
      orderId: updated.orderId,
      jobId: updated.id,
      status: updated.status,
      latitude: updated.lastLatitude,
      longitude: updated.lastLongitude,
      timestamp: now.toISOString(),
    });

    return updated;
  }

  async updateLocation(
    jobId: string,
    userId: string,
    dto: UpdateRiderLocationDto,
  ) {
    const rider = await this.getRiderForUser(userId);
    const job = await this.prisma.deliveryJob.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException(`Delivery job ${jobId} not found`);
    }
    if (job.riderId !== rider.id) {
      throw new ForbiddenException('Cannot update location for another rider job');
    }
    if (!['accepted', 'at_pickup', 'picked_up', 'at_dropoff'].includes(job.status)) {
      throw new BadRequestException(
        `Cannot share location for job in "${job.status}" status`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.deliveryJob.update({
      where: { id: job.id },
      data: {
        lastLatitude: dto.latitude,
        lastLongitude: dto.longitude,
        lastLocationAt: now,
      },
    });

    await this.prisma.riderProfile.update({
      where: { id: rider.id },
      data: {
        currentLatitude: dto.latitude,
        currentLongitude: dto.longitude,
      },
    });

    this.emitEvent({
      type: 'location',
      orderId: updated.orderId,
      jobId: updated.id,
      status: updated.status,
      latitude: dto.latitude,
      longitude: dto.longitude,
      timestamp: now.toISOString(),
    });

    return updated;
  }

  async getOrderTracking(
    orderId: string,
    tenantId?: string,
    customerId?: string,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    if (tenantId && order.tenantId !== tenantId) {
      throw new ForbiddenException('Order not accessible in this tenant');
    }
    if (customerId && order.customerId !== customerId) {
      throw new ForbiddenException('Order not accessible by this customer');
    }

    const job = await this.prisma.deliveryJob.findUnique({
      where: { orderId },
      include: { rider: true },
    });

    return {
      orderId: order.id,
      orderStatus: order.status,
      job: job
        ? {
            id: job.id,
            status: job.status,
            lastLatitude: job.lastLatitude,
            lastLongitude: job.lastLongitude,
            lastLocationAt: job.lastLocationAt,
            acceptedAt: job.acceptedAt,
            pickedUpAt: job.pickedUpAt,
            completedAt: job.completedAt,
            dropoffPhotoUrl: job.dropoffPhotoUrl,
            rider: job.rider
              ? {
                  id: job.rider.id,
                  fullName: job.rider.fullName,
                  phone: job.rider.phone,
                  vehicleType: job.rider.vehicleType,
                  vehiclePlate: job.rider.vehiclePlate,
                  rating: job.rider.rating,
                }
              : null,
          }
        : null,
    };
  }

  streamOrderTracking(orderId: string): Observable<MessageEvent> {
    return this.trackingEvents$.pipe(
      filter((event) => event.orderId === orderId),
      map((event) => ({ data: event })),
    );
  }

  private emitEvent(event: TrackingEvent) {
    this.trackingEvents$.next(event);
  }

  private async getRiderForUser(userId: string) {
    const rider = await this.prisma.riderProfile.findUnique({
      where: { userId },
    });
    if (!rider) {
      throw new NotFoundException('Rider profile not found');
    }
    return rider;
  }
}
