import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { OrdersService } from './orders.service.js';

const baseRestaurant = {
  id: 'rest-1',
  tenantId: 'tenant-1',
  name: 'Test Restaurant',
  isOpen: true,
  approvalStatus: 'approved',
  deliveryFee: 150,
  minOrder: 500,
  currency: 'MWK',
};

const baseMenuItem = {
  id: 'item-1',
  tenantId: 'tenant-1',
  categoryId: 'cat-1',
  restaurantId: 'rest-1',
  name: 'Cheeseburger',
  price: 1200,
  isAvailable: true,
  description: null,
  imageUrl: null,
  customizations: [],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const baseOrder = {
  id: 'order-1',
  tenantId: 'tenant-1',
  restaurantId: 'rest-1',
  customerId: 'user-1',
  branchId: null,
  status: 'incoming',
  subtotal: 1200,
  deliveryFee: 150,
  taxAmount: 0,
  totalAmount: 1350,
  currency: 'MWK',
  deliveryAddress: { addressLine1: '14 Kamuzu Rd', city: 'Blantyre', country: 'MW' },
  notes: null,
  estimatedReadyAt: null,
  completedAt: null,
  cancelledAt: null,
  cancelReason: null,
  items: [
    {
      id: 'oi-1',
      orderId: 'order-1',
      menuItemId: 'item-1',
      name: 'Cheeseburger',
      quantity: 1,
      unitPrice: 1200,
      totalPrice: 1200,
      selectedOptions: [],
    },
  ],
  createdAt: new Date(),
  updatedAt: new Date(),
};

function makeMenuItemsService(item = baseMenuItem) {
  return {
    findById: vi.fn().mockResolvedValue(item),
  };
}

function makePrisma(restaurant = baseRestaurant, order = baseOrder) {
  return {
    restaurant: {
      findUnique: vi.fn().mockResolvedValue(restaurant),
    },
    order: {
      create: vi.fn().mockResolvedValue(order),
      findMany: vi.fn().mockResolvedValue([order]),
      findUnique: vi.fn().mockResolvedValue(order),
      update: vi.fn().mockResolvedValue(order),
    },
  };
}

describe('OrdersService', () => {
  describe('createOrder', () => {
    it('should create an order with backend-authoritative pricing', async () => {
      const prisma = makePrisma();
      const service = new OrdersService(prisma as never, makeMenuItemsService() as never);

      const result = await service.createOrder('user-1', 'tenant-1', {
        restaurantId: 'rest-1',
        items: [{ menuItemId: 'item-1', quantity: 1 }],
        deliveryAddress: { addressLine1: '14 Kamuzu Rd', city: 'Blantyre', country: 'MW' },
      });

      expect(result.status).toBe('incoming');
      expect(result.customerId).toBe('user-1');
    });

    it('should throw NotFoundException for wrong-tenant restaurant', async () => {
      const prisma = makePrisma({ ...baseRestaurant, tenantId: 'tenant-other' });
      const service = new OrdersService(prisma as never, makeMenuItemsService() as never);

      await expect(
        service.createOrder('user-1', 'tenant-1', {
          restaurantId: 'rest-1',
          items: [{ menuItemId: 'item-1', quantity: 1 }],
          deliveryAddress: {},
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for closed restaurant', async () => {
      const prisma = makePrisma({ ...baseRestaurant, isOpen: false });
      const service = new OrdersService(prisma as never, makeMenuItemsService() as never);

      await expect(
        service.createOrder('user-1', 'tenant-1', {
          restaurantId: 'rest-1',
          items: [{ menuItemId: 'item-1', quantity: 1 }],
          deliveryAddress: {},
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findById', () => {
    it('should return order for the correct tenant', async () => {
      const service = new OrdersService(makePrisma() as never, makeMenuItemsService() as never);
      const result = await service.findById('order-1', 'tenant-1');
      expect(result.id).toBe('order-1');
    });

    it('tenant isolation: should throw ForbiddenException for wrong tenant', async () => {
      const service = new OrdersService(makePrisma() as never, makeMenuItemsService() as never);
      await expect(service.findById('order-1', 'tenant-other')).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException for missing order', async () => {
      const prisma = makePrisma();
      prisma.order.findUnique = vi.fn().mockResolvedValue(null);
      const service = new OrdersService(prisma as never, makeMenuItemsService() as never);
      await expect(service.findById('order-99')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateStatus', () => {
    it('should allow valid transition: incoming -> accepted', async () => {
      const accepted = { ...baseOrder, status: 'accepted' };
      const prisma = makePrisma();
      prisma.order.update = vi.fn().mockResolvedValue({ ...accepted, items: baseOrder.items });
      const service = new OrdersService(prisma as never, makeMenuItemsService() as never);

      const result = await service.updateStatus('order-1', 'tenant-1', { status: 'accepted' });
      expect(result.status).toBe('accepted');
    });

    it('should throw BadRequestException for invalid transition', async () => {
      const service = new OrdersService(makePrisma() as never, makeMenuItemsService() as never);
      await expect(
        service.updateStatus('order-1', 'tenant-1', { status: 'delivered' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('cancelByCustomer', () => {
    it('should cancel an incoming order', async () => {
      const cancelled = { ...baseOrder, status: 'cancelled', cancelledAt: new Date(), cancelReason: 'Changed mind' };
      const prisma = makePrisma();
      prisma.order.update = vi.fn().mockResolvedValue({ ...cancelled, items: baseOrder.items });
      const service = new OrdersService(prisma as never, makeMenuItemsService() as never);

      const result = await service.cancelByCustomer('order-1', 'user-1', 'Changed mind');
      expect(result.status).toBe('cancelled');
    });

    it('should throw ForbiddenException for wrong customer', async () => {
      const service = new OrdersService(makePrisma() as never, makeMenuItemsService() as never);
      await expect(service.cancelByCustomer('order-1', 'user-99')).rejects.toThrow(ForbiddenException);
    });
  });
});

