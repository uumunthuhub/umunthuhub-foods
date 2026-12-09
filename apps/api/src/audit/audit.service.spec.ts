import { describe, it, expect, vi } from 'vitest';
import { AuditService } from './audit.service.js';

const baseEvent = {
  id: 'audit-1',
  tenantId: 'tenant-1',
  actorId: 'user-1',
  action: 'restaurant.approval',
  entityType: 'restaurant',
  entityId: 'rest-1',
  metadata: { approvalStatus: 'approved' },
  createdAt: new Date('2026-01-01'),
};

function makePrisma(events = [baseEvent], created = baseEvent) {
  return {
    auditEvent: {
      create: vi.fn().mockResolvedValue(created),
      findMany: vi.fn().mockResolvedValue(events),
    },
  };
}

describe('AuditService', () => {
  it('should record an immutable audit event', async () => {
    const prisma = makePrisma();
    const service = new AuditService(prisma as never);

    const result = await service.log({
      tenantId: 'tenant-1',
      actorId: 'user-1',
      action: 'restaurant.approval',
      entityType: 'restaurant',
      entityId: 'rest-1',
      metadata: { approvalStatus: 'approved' },
    });

    expect(prisma.auditEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenantId: 'tenant-1',
        actorId: 'user-1',
        action: 'restaurant.approval',
        entityType: 'restaurant',
        entityId: 'rest-1',
      }),
    });
    expect(result.id).toBe('audit-1');
  });

  it('should scope findAll by tenantId and clamp pagination', async () => {
    const prisma = makePrisma();
    const service = new AuditService(prisma as never);

    const results = await service.findAll({
      tenantId: 'tenant-1',
      entityType: 'restaurant',
      limit: 500,
      offset: -5,
    });

    expect(prisma.auditEvent.findMany).toHaveBeenCalledWith({
      where: {
        tenantId: 'tenant-1',
        entityType: 'restaurant',
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
      skip: 0,
    });
    expect(results).toHaveLength(1);
  });
});

