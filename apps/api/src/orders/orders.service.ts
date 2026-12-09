import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { MenuItemsService } from '../menu/menu-items.service.js';
import { DeliveryZonesService } from '../delivery-zones/delivery-zones.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto.js';

// Valid status transitions
const VALID_TRANSITIONS: Record<string, string[]> = {
  incoming: ['accepted', 'cancelled'],
  accepted: ['cooking', 'cancelled'],
  cooking: ['ready'],
  ready: ['picked_up'],
  picked_up: ['delivered'],
  delivered: [],
  cancelled: [],
};

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  selectedOptions: any[];
}

export interface Order {
  id: string;
  tenantId: string;
  restaurantId: string;
  customerId: string;
  branchId: string | null;
  status: string;
  subtotal: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  deliveryAddress: Record<string, unknown>;
  notes: string | null;
  estimatedReadyAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  items: OrderItem[];
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class OrdersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MenuItemsService) private readonly menuItemsService: MenuItemsService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
    @Optional()
    @Inject(DeliveryZonesService)
    private readonly deliveryZonesService?: DeliveryZonesService,
    @Optional()
    @Inject(InventoryService)
    private readonly inventoryService?: InventoryService,
  ) {}

  // ── Create ────────────────────────────────────────────────────────────────

  async createOrder(customerId: string, tenantId: string, dto: CreateOrderDto): Promise<Order> {
    // Fetch restaurant to get deliveryFee and tenantId validation
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: dto.restaurantId },
    });

    if (!restaurant || restaurant.tenantId !== tenantId) {
      throw new NotFoundException(`Restaurant ${dto.restaurantId} not found in this tenant`);
    }

    if (!restaurant.isOpen || restaurant.approvalStatus !== 'approved') {
      throw new BadRequestException('Restaurant is not currently accepting orders');
    }

    // Backend-authoritative pricing: fetch each menu item from DB
    const resolvedItems: {
      menuItemId: string;
      name: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
      selectedOptions: Prisma.InputJsonValue;
    }[] = [];

    for (const item of dto.items) {
      const menuItem = await this.menuItemsService.findById(item.menuItemId, tenantId);
      if (!menuItem.isAvailable) {
        throw new BadRequestException(`Menu item "${menuItem.name}" is not available`);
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
        selectedOptions: (item.selectedOptions ?? []) as unknown as Prisma.InputJsonValue,
      });
    }

    const subtotal = resolvedItems.reduce((sum, i) => sum + i.totalPrice, 0);
    let deliveryFee = Number(restaurant.deliveryFee ?? 0);
    let minOrder = Number(restaurant.minOrder ?? 0);

    if (this.deliveryZonesService) {
      const addr = dto.deliveryAddress ?? {};
      const city = typeof addr['city'] === 'string' ? addr['city'] : undefined;
      const area = typeof addr['area'] === 'string' ? addr['area'] : undefined;
      const distanceKm =
        typeof addr['distanceKm'] === 'number' ? addr['distanceKm'] : undefined;

      const zoneCheck = await this.deliveryZonesService.evaluateServiceability(
        tenantId,
        {
          restaurantId: dto.restaurantId,
          city,
          area,
          distanceKm,
          subtotal,
        },
      );
      if (!zoneCheck.serviceable) {
        throw new BadRequestException(
          zoneCheck.reason ?? 'Delivery address is outside serviceable zones',
        );
      }
      if (zoneCheck.feeSource === 'delivery_zone') {
        deliveryFee = zoneCheck.deliveryFee;
        minOrder = zoneCheck.minOrder;
      }
    }

    const taxRate = 0; // TODO: get from tenant config
    const taxAmount = Math.round(subtotal * taxRate * 100) / 100;
    const totalAmount = subtotal + deliveryFee + taxAmount;

    if (subtotal < minOrder) {
      throw new BadRequestException(
        `Order subtotal must be at least ${minOrder} MWK`,
      );
    }

    const order = await this.prisma.order.create({
      data: {
        tenantId,
        restaurantId: dto.restaurantId,
        customerId,
        branchId: dto.branchId,
        status: 'incoming',
        subtotal,
        deliveryFee,
        taxAmount,
        totalAmount,
        currency: 'MWK',
        deliveryAddress: dto.deliveryAddress as unknown as Prisma.InputJsonValue,
        notes: dto.notes,
        items: {
          create: resolvedItems,
        },
      },
      include: { items: true },
    });

    await this.inventoryService?.deductStockForOrder(
      tenantId,
      order.id,
      resolvedItems.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity })),
      customerId,
    );

    await this.auditService?.log({
      tenantId: order.tenantId,
      actorId: customerId,
      action: 'order.create',
      entityType: 'order',
      entityId: order.id,
      metadata: { totalAmount: order.totalAmount, currency: order.currency },
    });

    return this.mapToOrder(order);
  }

  async findByCustomer(customerId: string): Promise<Order[]> {
    const orders = await this.prisma.order.findMany({
      where: { customerId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return orders.map(this.mapToOrder);
  }

  async findByTenant(tenantId: string): Promise<Order[]> {
    const orders = await this.prisma.order.findMany({
      where: { tenantId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return orders.map(this.mapToOrder);
  }

  async findById(id: string, tenantId?: string, customerId?: string): Promise<Order> {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!order) throw new NotFoundException(`Order ${id} not found`);

    // Tenant staff can see any order in their tenant; customers only their own
    if (tenantId && order.tenantId !== tenantId) {
      throw new ForbiddenException('Order not accessible in this tenant');
    }
    if (customerId && order.customerId !== customerId) {
      throw new ForbiddenException('Order not accessible by this customer');
    }

    return this.mapToOrder(order);
  }

  // ── Status Transitions ────────────────────────────────────────────────────

  async updateStatus(id: string, tenantId: string, dto: UpdateOrderStatusDto): Promise<Order> {
    const order = await this.findById(id, tenantId);

    const allowed = VALID_TRANSITIONS[order.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition order from "${order.status}" to "${dto.status}"`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.status === 'delivered' && { completedAt: now }),
        ...(dto.status === 'cancelled' && {
          cancelledAt: now,
          cancelReason: dto.cancelReason ?? null,
        }),
      },
      include: { items: true },
    });

    return this.mapToOrder(updated);
  }

  async cancelByCustomer(id: string, customerId: string, reason?: string): Promise<Order> {
    const order = await this.findById(id, undefined, customerId);

    if (!['incoming', 'accepted'].includes(order.status)) {
      throw new BadRequestException('Order can only be cancelled before cooking starts');
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelReason: reason ?? 'Cancelled by customer',
      },
      include: { items: true },
    });

    return this.mapToOrder(updated);
  }

  // ── Map ───────────────────────────────────────────────────────────────────

  private mapToOrder(order: any): Order {
    return {
      id: order.id,
      tenantId: order.tenantId,
      restaurantId: order.restaurantId,
      customerId: order.customerId,
      branchId: order.branchId,
      status: order.status,
      subtotal: Number(order.subtotal),
      deliveryFee: Number(order.deliveryFee),
      taxAmount: Number(order.taxAmount),
      totalAmount: Number(order.totalAmount),
      currency: order.currency,
      deliveryAddress: order.deliveryAddress as Record<string, unknown>,
      notes: order.notes,
      estimatedReadyAt: order.estimatedReadyAt,
      completedAt: order.completedAt,
      cancelledAt: order.cancelledAt,
      cancelReason: order.cancelReason,
      items: (order.items ?? []).map((i: any) => ({
        id: i.id,
        orderId: i.orderId,
        menuItemId: i.menuItemId,
        name: i.name,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
        totalPrice: Number(i.totalPrice),
        selectedOptions: i.selectedOptions as any[],
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}
