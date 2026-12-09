import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationsService } from './notifications.service.js';

function makePrisma() {
  return {
    notificationLog: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('NotificationsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: NotificationsService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new NotificationsService(
      prisma as never,
      { get: vi.fn().mockReturnValue(undefined) } as never,
      audit as never,
    );
  });

  it('enqueues a push notification and logs audit event', async () => {
    prisma.notificationLog.create.mockResolvedValue({
      id: 'notif-1',
      tenantId: 'tenant-1',
      channel: 'push',
      templateKey: 'order.created',
      status: 'queued',
      provider: 'in_app_queue:push',
    });
    prisma.notificationLog.findUnique.mockResolvedValue({
      id: 'notif-1',
      tenantId: 'tenant-1',
      channel: 'push',
      templateKey: 'order.created',
      status: 'queued',
    });
    prisma.notificationLog.update.mockResolvedValue({
      id: 'notif-1',
      status: 'sent',
    });

    const queued = await service.enqueueNotification('tenant-1', 'user-1', {
      channel: 'push',
      templateKey: 'order.created',
      body: 'Your order is confirmed',
    });

    expect(queued.status).toBe('queued');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'notification.queued' }),
    );
  });

  it('processes push notification to sent and skips unconfigured sms channel', async () => {
    prisma.notificationLog.findUnique.mockResolvedValue({
      id: 'notif-push',
      channel: 'push',
      templateKey: 'order.ready',
    });
    prisma.notificationLog.update.mockResolvedValue({
      id: 'notif-push',
      status: 'sent',
    });

    const sent = await service.processJob('notif-push');
    expect(sent.status).toBe('sent');

    prisma.notificationLog.findUnique.mockResolvedValue({
      id: 'notif-sms',
      channel: 'sms',
      templateKey: 'order.ready',
    });
    prisma.notificationLog.update.mockResolvedValue({
      id: 'notif-sms',
      status: 'skipped',
    });

    const skipped = await service.processJob('notif-sms');
    expect(skipped.status).toBe('skipped');
  });

  it('enforces tenant isolation on retryNotification', async () => {
    prisma.notificationLog.findUnique.mockResolvedValue({
      id: 'notif-1',
      tenantId: 'tenant-other',
      status: 'failed',
    });

    await expect(
      service.retryNotification('notif-1', 'tenant-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
