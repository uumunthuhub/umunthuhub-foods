import {
  BadRequestException,
  Inject,
  Injectable,
  MessageEvent,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Observable, Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  CreateKdsTicketsDto,
  UpdateKdsTicketStatusDto,
} from './dto/kds.dto.js';

export interface KdsStreamEvent {
  type: 'created' | 'updated';
  tenantId: string;
  ticketId: string;
  orderId: string;
  station: string;
  status: string;
  timestamp: string;
}

const VALID_TICKET_TRANSITIONS: Record<string, string[]> = {
  queued: ['in_progress', 'ready', 'cancelled'],
  in_progress: ['ready', 'cancelled'],
  ready: ['bumped', 'cancelled'],
  bumped: [],
  cancelled: [],
};

@Injectable()
export class KdsService {
  private readonly ticketEvents$ = new Subject<KdsStreamEvent>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async routeOrderToKds(
    tenantId: string,
    actorId: string | undefined,
    dto: CreateKdsTicketsDto,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: { items: true },
    });
    if (!order || order.tenantId !== tenantId) {
      throw new NotFoundException(`Order ${dto.orderId} not found in this tenant`);
    }

    const routes =
      dto.stations && dto.stations.length > 0
        ? dto.stations
        : [{ station: 'main_kitchen' }];

    const createdTickets = [];
    for (const route of routes) {
      const routedItems = route.itemIds?.length
        ? order.items.filter((i) => route.itemIds!.includes(i.id))
        : order.items;

      const ticket = await this.prisma.kdsTicket.create({
        data: {
          tenantId,
          branchId: order.branchId ?? null,
          orderId: order.id,
          station: route.station,
          status: 'queued',
          priority: dto.priority ?? 0,
          items: routedItems as unknown as Prisma.InputJsonValue,
          notes: dto.notes ?? order.notes ?? null,
        },
      });

      createdTickets.push(ticket);
      this.ticketEvents$.next({
        type: 'created',
        tenantId,
        ticketId: ticket.id,
        orderId: order.id,
        station: ticket.station,
        status: ticket.status,
        timestamp: new Date().toISOString(),
      });
    }

    if (order.status === 'incoming') {
      await this.prisma.order.update({
        where: { id: order.id },
        data: { status: 'accepted' },
      });
    }

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'kds.order.routed',
      entityType: 'order',
      entityId: order.id,
      metadata: {
        ticketCount: createdTickets.length,
        stations: createdTickets.map((t) => t.station),
      },
    });

    return createdTickets;
  }

  async listTickets(
    tenantId: string,
    filters?: { station?: string; status?: string; branchId?: string },
  ) {
    return this.prisma.kdsTicket.findMany({
      where: {
        tenantId,
        ...(filters?.station ? { station: filters.station } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.branchId ? { branchId: filters.branchId } : {}),
      },
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async updateTicketStatus(
    ticketId: string,
    tenantId: string,
    actorId: string | undefined,
    dto: UpdateKdsTicketStatusDto,
  ) {
    const ticket = await this.prisma.kdsTicket.findUnique({
      where: { id: ticketId },
    });
    if (!ticket || ticket.tenantId !== tenantId) {
      throw new NotFoundException(`KDS ticket ${ticketId} not found`);
    }

    const allowed = VALID_TICKET_TRANSITIONS[ticket.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition ticket from "${ticket.status}" to "${dto.status}"`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.kdsTicket.update({
      where: { id: ticket.id },
      data: {
        status: dto.status,
        ...(dto.status === 'in_progress' && { startedAt: now }),
        ...(dto.status === 'ready' && { readyAt: now }),
        ...(dto.status === 'bumped' && { bumpedAt: now }),
      },
    });

    if (dto.status === 'in_progress') {
      const order = await this.prisma.order.findUnique({
        where: { id: ticket.orderId },
      });
      if (order && ['incoming', 'accepted'].includes(order.status)) {
        await this.prisma.order.update({
          where: { id: order.id },
          data: { status: 'cooking' },
        });
      }
    } else if (dto.status === 'ready' || dto.status === 'bumped') {
      const siblings = await this.prisma.kdsTicket.findMany({
        where: { orderId: ticket.orderId, tenantId },
      });
      const activeSiblings = siblings.filter((s) => s.status !== 'cancelled');
      const allReady =
        activeSiblings.length > 0 &&
        activeSiblings.every(
          (s) => s.status === 'ready' || s.status === 'bumped',
        );
      if (allReady) {
        await this.prisma.order.update({
          where: { id: ticket.orderId },
          data: { status: 'ready' },
        });
      }
    }

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'kds.ticket.updated',
      entityType: 'kds_ticket',
      entityId: updated.id,
      metadata: { orderId: updated.orderId, station: updated.station, status: updated.status },
    });

    this.ticketEvents$.next({
      type: 'updated',
      tenantId,
      ticketId: updated.id,
      orderId: updated.orderId,
      station: updated.station,
      status: updated.status,
      timestamp: now.toISOString(),
    });

    return updated;
  }

  streamTenantTickets(tenantId: string): Observable<MessageEvent> {
    return this.ticketEvents$.pipe(
      filter((event) => event.tenantId === tenantId),
      map((event) => ({ data: event })),
    );
  }
}
