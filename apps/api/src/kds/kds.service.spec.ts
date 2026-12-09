import { NotFoundException } from '@nestjs/common';
import { firstValueFrom, take } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KdsService } from './kds.service.js';

function makePrisma() {
  return {
    order: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    kdsTicket: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('KdsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: KdsService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    prisma = makePrisma();
    service = new KdsService(prisma as never, audit as never);
  });

  it('routes an order to multiple stations and emits KDS stream events', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      tenantId: 'tenant-1',
      branchId: null,
      status: 'incoming',
      notes: 'Extra hot',
      items: [
        { id: 'oi-1', name: 'Peri-Peri Chicken', quantity: 1 },
        { id: 'oi-2', name: 'Mango Juice', quantity: 2 },
      ],
    });
    prisma.kdsTicket.create
      .mockResolvedValueOnce({
        id: 't-grill',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        station: 'grill',
        status: 'queued',
      })
      .mockResolvedValueOnce({
        id: 't-bar',
        tenantId: 'tenant-1',
        orderId: 'order-1',
        station: 'bar',
        status: 'queued',
      });

    const streamPromise = firstValueFrom(
      service.streamTenantTickets('tenant-1').pipe(take(1)),
    );

    const tickets = await service.routeOrderToKds('tenant-1', 'staff-1', {
      orderId: 'order-1',
      stations: [
        { station: 'grill', itemIds: ['oi-1'] },
        { station: 'bar', itemIds: ['oi-2'] },
      ],
    });

    expect(tickets).toHaveLength(2);
    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: 'order-1' },
      data: { status: 'accepted' },
    });
    const evt = await streamPromise;
    expect(evt.data).toEqual(
      expect.objectContaining({ type: 'created', station: 'grill' }),
    );
  });

  it('marks order cooking on in_progress and ready when all station tickets are ready', async () => {
    prisma.kdsTicket.findUnique.mockResolvedValue({
      id: 't-grill',
      tenantId: 'tenant-1',
      orderId: 'order-1',
      station: 'grill',
      status: 'queued',
    });
    prisma.kdsTicket.update.mockResolvedValue({
      id: 't-grill',
      tenantId: 'tenant-1',
      orderId: 'order-1',
      station: 'grill',
      status: 'in_progress',
    });
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      status: 'accepted',
    });

    await service.updateTicketStatus('t-grill', 'tenant-1', 'chef-1', {
      status: 'in_progress',
    });
    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: 'order-1' },
      data: { status: 'cooking' },
    });

    prisma.kdsTicket.findUnique.mockResolvedValue({
      id: 't-grill',
      tenantId: 'tenant-1',
      orderId: 'order-1',
      station: 'grill',
      status: 'in_progress',
    });
    prisma.kdsTicket.update.mockResolvedValue({
      id: 't-grill',
      tenantId: 'tenant-1',
      orderId: 'order-1',
      station: 'grill',
      status: 'ready',
    });
    prisma.kdsTicket.findMany.mockResolvedValue([
      { id: 't-grill', status: 'ready' },
      { id: 't-bar', status: 'bumped' },
    ]);

    await service.updateTicketStatus('t-grill', 'tenant-1', 'chef-1', {
      status: 'ready',
    });
    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: 'order-1' },
      data: { status: 'ready' },
    });
  });

  it('enforces tenant isolation on updateTicketStatus', async () => {
    prisma.kdsTicket.findUnique.mockResolvedValue({
      id: 't-1',
      tenantId: 'tenant-other',
      status: 'queued',
    });

    await expect(
      service.updateTicketStatus('t-1', 'tenant-1', 'chef-1', {
        status: 'in_progress',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
