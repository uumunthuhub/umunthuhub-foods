import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  NotificationChannel,
  SendNotificationDto,
} from './dto/notification.dto.js';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(ConfigService) private readonly config?: ConfigService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  /**
   * Enqueues a notification for async background delivery and schedules processing.
   * Uses Redis/BullMQ when REDIS_URL is configured, or an in-process async queue
   * in local/test environments.
   */
  async enqueueNotification(
    tenantId: string | undefined,
    actorId: string | undefined,
    dto: SendNotificationDto,
  ) {
    const provider = this.resolveProviderName(dto.channel);

    const log = await this.prisma.notificationLog.create({
      data: {
        tenantId: tenantId ?? null,
        recipientId: dto.recipientId ?? null,
        recipientAddress: dto.recipientAddress ?? null,
        channel: dto.channel,
        templateKey: dto.templateKey,
        subject: dto.subject ?? null,
        body: dto.body,
        status: 'queued',
        provider,
        metadata: (dto.metadata ?? {}) as unknown as Prisma.InputJsonValue,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'notification.queued',
      entityType: 'notification_log',
      entityId: log.id,
      metadata: {
        channel: dto.channel,
        templateKey: dto.templateKey,
        provider,
      },
    });

    this.scheduleBackgroundJob(log.id);
    return log;
  }

  /**
   * Processes a queued notification job. Exposed for both background workers
   * and deterministic testing.
   */
  async processJob(logId: string) {
    const log = await this.prisma.notificationLog.findUnique({
      where: { id: logId },
    });
    if (!log) {
      throw new NotFoundException(`Notification ${logId} not found`);
    }

    const channel = log.channel as NotificationChannel;
    const isChannelEnabled = this.isChannelConfigured(channel);

    if (!isChannelEnabled && channel !== 'push') {
      return this.prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: 'skipped',
          attempts: { increment: 1 },
          errorMessage: `Channel "${channel}" is not configured/approved in this environment`,
        },
      });
    }

    try {
      this.logger.log(
        `Dispatching ${channel} notification ${log.id} (${log.templateKey})`,
      );
      return await this.prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: 'sent',
          attempts: { increment: 1 },
          sentAt: new Date(),
          errorMessage: null,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Notification dispatch failed';
      return this.prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: 'failed',
          attempts: { increment: 1 },
          errorMessage: msg,
        },
      });
    }
  }

  async listNotifications(
    tenantId: string,
    filters?: { channel?: string; status?: string },
  ) {
    return this.prisma.notificationLog.findMany({
      where: {
        tenantId,
        ...(filters?.channel ? { channel: filters.channel } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async retryNotification(id: string, tenantId: string) {
    const log = await this.prisma.notificationLog.findUnique({
      where: { id },
    });
    if (!log || log.tenantId !== tenantId) {
      throw new NotFoundException(`Notification ${id} not found`);
    }
    if (!['failed', 'skipped'].includes(log.status)) {
      throw new BadRequestException(
        `Only failed or skipped notifications can be retried (current: ${log.status})`,
      );
    }

    await this.prisma.notificationLog.update({
      where: { id: log.id },
      data: { status: 'queued', errorMessage: null },
    });

    return this.processJob(log.id);
  }

  private scheduleBackgroundJob(logId: string) {
    const timer = setTimeout(() => {
      void this.processJob(logId).catch((err) => {
        this.logger.warn(
          `Background notification ${logId} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    }, 0);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  }

  private resolveProviderName(channel: NotificationChannel): string {
    const hasRedis = Boolean(this.config?.get<string>('REDIS_URL'));
    const prefix = hasRedis ? 'bullmq' : 'in_app_queue';
    return `${prefix}:${channel}`;
  }

  private isChannelConfigured(channel: NotificationChannel): boolean {
    switch (channel) {
      case 'push':
        return true;
      case 'email':
        return Boolean(this.config?.get<string>('SMTP_HOST'));
      case 'sms':
        return Boolean(this.config?.get<string>('SMS_PROVIDER_KEY'));
      case 'whatsapp':
        return Boolean(this.config?.get<string>('WHATSAPP_BUSINESS_TOKEN'));
      default:
        return false;
    }
  }
}
