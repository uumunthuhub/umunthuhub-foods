import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';

export interface LogAuditEventInput {
  tenantId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AuditEventRecord {
  id: string;
  tenantId: string | null;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

@Injectable()
export class AuditService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async log(input: LogAuditEventInput): Promise<AuditEventRecord> {
    const event = await this.prisma.auditEvent.create({
      data: {
        tenantId: input.tenantId ?? null,
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: (input.metadata ?? {}) as unknown as Prisma.InputJsonValue,
      },
    });

    return this.mapToRecord(event);
  }

  async findAll(params: {
    tenantId?: string;
    entityType?: string;
    action?: string;
    limit?: number;
    offset?: number;
  }): Promise<AuditEventRecord[]> {
    const limit = Math.min(Math.max(params.limit ?? 50, 1), 200);
    const offset = Math.max(params.offset ?? 0, 0);

    const events = await this.prisma.auditEvent.findMany({
      where: {
        ...(params.tenantId !== undefined && { tenantId: params.tenantId }),
        ...(params.entityType !== undefined && { entityType: params.entityType }),
        ...(params.action !== undefined && { action: params.action }),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    return events.map(this.mapToRecord);
  }

  private mapToRecord(event: {
    id: string;
    tenantId: string | null;
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    metadata: unknown;
    createdAt: Date;
  }): AuditEventRecord {
    return {
      id: event.id,
      tenantId: event.tenantId,
      actorId: event.actorId,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      metadata: (event.metadata as Record<string, unknown>) ?? {},
      createdAt: event.createdAt,
    };
  }
}

