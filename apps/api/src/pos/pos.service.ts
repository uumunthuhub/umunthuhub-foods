import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { MenuItemsService } from '../menu/menu-items.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  ClosePosShiftDto,
  CreatePosOrderDto,
  OpenPosShiftDto,
} from './dto/pos.dto.js';

@Injectable()
export class PosService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MenuItemsService) private readonly menuItemsService: MenuItemsService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async openShift(tenantId: string, cashierId: string, dto: OpenPosShiftDto) {
    const existing = await this.prisma.posShift.findFirst({
      where: { tenantId, cashierId, status: 'open' },
    });
    if (existing) {
      throw new BadRequestException('Cashier already has an open POS shift');
    }

    const shift = await this.prisma.posShift.create({
      data: {
        tenantId,
        branchId: dto.branchId ?? null,
        cashierId,
        status: 'open',
        openingFloat: dto.openingFloat,
        expectedCash: dto.openingFloat,
        notes: dto.notes ?? null,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId: cashierId,
      action: 'pos.shift.opened',
      entityType: 'pos_shift',
      entityId: shift.id,
      metadata: { openingFloat: dto.openingFloat },
    });

    return shift;
  }

  async getActiveShift(tenantId: string, cashierId: string) {
    return this.prisma.posShift.findFirst({
      where: { tenantId, cashierId, status: 'open' },
    });
  }

  async closeShift(
    shiftId: string,
    tenantId: string,
    cashierId: string,
    dto: ClosePosShiftDto,
  ) {
    const shift = await this.prisma.posShift.findUnique({
      where: { id: shiftId },
    });
    if (!shift || shift.tenantId !== tenantId) {
      throw new NotFoundException(`POS shift ${shiftId} not found`);
    }
    if (shift.status !== 'open') {
      throw new BadRequestException('POS shift is already closed');
    }

    const variance =
      Math.round((dto.countedCash - Number(shift.expectedCash)) * 100) / 100;

    const closed = await this.prisma.posShift.update({
      where: { id: shift.id },
      data: {
        status: 'closed',
        countedCash: dto.countedCash,
        variance,
        closedAt: new Date(),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId: cashierId,
      action: 'pos.shift.closed',
      entityType: 'pos_shift',
      entityId: closed.id,
      metadata: {
        expectedCash: shift.expectedCash,
        countedCash: dto.countedCash,
        variance,
      },
    });

    return closed;
  }

  async createPosOrder(
    tenantId: string,
    cashierId: string,
    dto: CreatePosOrderDto,
  ) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: dto.restaurantId },
    });
    if (!restaurant || restaurant.tenantId !== tenantId) {
      throw new NotFoundException(
        `Restaurant ${dto.restaurantId} not found in this tenant`,
      );
    }

    const resolvedItems: {
      menuItemId: string;
      name: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
      selectedOptions: Prisma.InputJsonValue;
    }[] = [];

    for (const item of dto.items) {
      const menuItem = await this.menuItemsService.findById(
        item.menuItemId,
        tenantId,
      );
      if (!menuItem.isAvailable) {
        throw new BadRequestException(
          `Menu item "${menuItem.name}" is not available`,
        );
      }
      const optionsTotal = (item.selectedOptions ?? []).reduce(
        (sum, opt) => sum + (opt.price ?? 0),
        0,
      );
      const unitPrice = Number(menuItem.price) + optionsTotal;
      const totalPrice = unitPrice * item.quantity;

      resolvedItems.push({
        menuItemId: item.menuItemId,
        name: menuItem.name,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
        selectedOptions: (item.selectedOptions ??
          []) as unknown as Prisma.InputJsonValue,
      });
    }

    const subtotal = resolvedItems.reduce((sum, i) => sum + i.totalPrice, 0);
    const totalAmount = subtotal;
    const activeShift = await this.getActiveShift(tenantId, cashierId);

    const order = await this.prisma.order.create({
      data: {
        tenantId,
        restaurantId: dto.restaurantId,
        customerId: cashierId,
        branchId: dto.branchId ?? null,
        orderType: dto.orderType,
        tableNumber: dto.tableNumber ?? null,
        posShiftId: activeShift?.id ?? null,
        status: 'accepted',
        subtotal,
        deliveryFee: 0,
        taxAmount: 0,
        totalAmount,
        currency: 'MWK',
        deliveryAddress: {
          type: dto.orderType,
          customerName: dto.customerName ?? 'Walk-in Guest',
          ...(dto.tableNumber ? { tableNumber: dto.tableNumber } : {}),
        } as unknown as Prisma.InputJsonValue,
        notes: dto.notes ?? null,
        items: { create: resolvedItems },
      },
      include: { items: true },
    });

    const tx = await this.prisma.paymentTransaction.create({
      data: {
        tenantId,
        orderId: order.id,
        provider: 'pos_terminal',
        method: dto.paymentMethod,
        status: 'captured',
        amount: totalAmount,
        currency: 'MWK',
        metadata: {
          orderType: dto.orderType,
          posShiftId: activeShift?.id ?? null,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    await this.prisma.paymentLedgerEntry.create({
      data: {
        tenantId,
        transactionId: tx.id,
        entryType: 'captured',
        amount: totalAmount,
        currency: 'MWK',
        actorId: cashierId,
        note: `POS ${dto.orderType} payment (${dto.paymentMethod})`,
      },
    });

    if (activeShift) {
      await this.prisma.posShift.update({
        where: { id: activeShift.id },
        data: {
          ordersCount: { increment: 1 },
          ...(dto.paymentMethod === 'cash' && {
            expectedCash: { increment: totalAmount },
          }),
          ...(dto.paymentMethod === 'card' && {
            cardTotal: { increment: totalAmount },
          }),
          ...((dto.paymentMethod === 'mobile_money' ||
            dto.paymentMethod === 'paychangu') && {
            mobileMoneyTotal: { increment: totalAmount },
          }),
        },
      });
    }

    await this.auditService?.log({
      tenantId,
      actorId: cashierId,
      action: 'pos.order.created',
      entityType: 'order',
      entityId: order.id,
      metadata: {
        orderType: dto.orderType,
        paymentMethod: dto.paymentMethod,
        totalAmount,
      },
    });

    const receipt = this.buildReceipt(order, dto.paymentMethod);
    return { order, transaction: tx, receipt };
  }

  async generateReceipt(orderId: string, tenantId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, payments: true },
    });
    if (!order || order.tenantId !== tenantId) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    const paymentMethod = order.payments?.[0]?.method ?? 'cash';
    return this.buildReceipt(order, paymentMethod);
  }

  private buildReceipt(order: any, paymentMethod: string) {
    return {
      receiptNumber: `RCP-${String(order.id).slice(0, 8).toUpperCase()}`,
      orderId: order.id,
      tenantId: order.tenantId,
      orderType: order.orderType ?? 'walk_in',
      tableNumber: order.tableNumber ?? null,
      items: (order.items ?? []).map((i: any) => ({
        name: i.name,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
        totalPrice: Number(i.totalPrice),
      })),
      subtotal: Number(order.subtotal),
      taxAmount: Number(order.taxAmount ?? 0),
      totalAmount: Number(order.totalAmount),
      currency: order.currency ?? 'MWK',
      paymentMethod,
      issuedAt: new Date().toISOString(),
    };
  }
}
