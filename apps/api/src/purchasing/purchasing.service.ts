import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  CreatePurchaseOrderDto,
  CreateSupplierDto,
  ReceiveGoodsDto,
  UpdateSupplierDto,
} from './dto/purchasing.dto.js';

@Injectable()
export class PurchasingService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async createSupplier(
    tenantId: string,
    actorId: string | undefined,
    dto: CreateSupplierDto,
  ) {
    const supplier = await this.prisma.supplier.create({
      data: {
        tenantId,
        name: dto.name,
        contactName: dto.contactName ?? null,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        address: dto.address ?? null,
        paymentTerms: dto.paymentTerms ?? null,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'purchasing.supplier.created',
      entityType: 'supplier',
      entityId: supplier.id,
      metadata: { name: supplier.name },
    });

    return supplier;
  }

  async listSuppliers(tenantId: string) {
    return this.prisma.supplier.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async updateSupplier(
    id: string,
    tenantId: string,
    dto: UpdateSupplierDto,
  ) {
    const existing = await this.prisma.supplier.findUnique({ where: { id } });
    if (!existing || existing.tenantId !== tenantId) {
      throw new NotFoundException(`Supplier ${id} not found`);
    }

    return this.prisma.supplier.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.contactName !== undefined && { contactName: dto.contactName }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.paymentTerms !== undefined && { paymentTerms: dto.paymentTerms }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async createPurchaseOrder(
    tenantId: string,
    actorId: string | undefined,
    dto: CreatePurchaseOrderDto,
  ) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier || supplier.tenantId !== tenantId) {
      throw new NotFoundException(`Supplier ${dto.supplierId} not found`);
    }

    if (!dto.items.length) {
      throw new BadRequestException('Purchase order must contain at least one item');
    }

    for (const item of dto.items) {
      const ing = await this.prisma.ingredient.findUnique({
        where: { id: item.ingredientId },
      });
      if (!ing || ing.tenantId !== tenantId) {
        throw new NotFoundException(`Ingredient ${item.ingredientId} not found`);
      }
    }

    const totalCost =
      Math.round(
        dto.items.reduce(
          (sum, i) => sum + i.quantityOrdered * i.unitCost,
          0,
        ) * 100,
      ) / 100;

    const po = await this.prisma.purchaseOrder.create({
      data: {
        tenantId,
        branchId: dto.branchId ?? null,
        supplierId: supplier.id,
        status: dto.submitImmediately === false ? 'draft' : 'ordered',
        totalCost,
        expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : null,
        notes: dto.notes ?? null,
        createdById: actorId ?? null,
        items: {
          create: dto.items.map((i) => ({
            ingredientId: i.ingredientId,
            quantityOrdered: i.quantityOrdered,
            unitCost: i.unitCost,
          })),
        },
      },
      include: { items: true, supplier: true },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'purchasing.po.created',
      entityType: 'purchase_order',
      entityId: po.id,
      metadata: { supplierId: supplier.id, totalCost, status: po.status },
    });

    return po;
  }

  async listPurchaseOrders(tenantId: string, status?: string) {
    return this.prisma.purchaseOrder.findMany({
      where: {
        tenantId,
        ...(status ? { status } : {}),
      },
      include: { items: true, supplier: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async receiveGoods(
    poId: string,
    tenantId: string,
    actorId: string | undefined,
    dto: ReceiveGoodsDto,
  ) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { items: true },
    });
    if (!po || po.tenantId !== tenantId) {
      throw new NotFoundException(`Purchase order ${poId} not found`);
    }
    if (['cancelled', 'received'].includes(po.status)) {
      throw new BadRequestException(
        `Cannot receive goods for purchase order in "${po.status}" status`,
      );
    }

    for (const recv of dto.items) {
      const poItem = po.items.find((i) => i.id === recv.itemId);
      if (!poItem) {
        throw new NotFoundException(`PO item ${recv.itemId} not found`);
      }

      const nextReceived =
        Math.round((Number(poItem.quantityReceived) + recv.quantityReceived) * 1000) /
        1000;
      await this.prisma.purchaseOrderItem.update({
        where: { id: poItem.id },
        data: { quantityReceived: nextReceived },
      });

      const ingredient = await this.prisma.ingredient.findUnique({
        where: { id: poItem.ingredientId },
      });
      if (ingredient && ingredient.tenantId === tenantId) {
        const nextStock =
          Math.round(
            (Number(ingredient.currentStock) + recv.quantityReceived) * 1000,
          ) / 1000;

        await this.prisma.ingredient.update({
          where: { id: ingredient.id },
          data: {
            currentStock: nextStock,
            unitCost: poItem.unitCost,
          },
        });

        await this.prisma.stockMovement.create({
          data: {
            tenantId,
            ingredientId: ingredient.id,
            type: 'restock',
            quantityDelta: recv.quantityReceived,
            balanceAfter: nextStock,
            reason: `PO ${po.id} goods received`,
            actorId: actorId ?? null,
          },
        });

        if (recv.batchCode) {
          await this.prisma.ingredientBatch.create({
            data: {
              tenantId,
              ingredientId: ingredient.id,
              batchCode: recv.batchCode,
              quantity: recv.quantityReceived,
              remaining: recv.quantityReceived,
              expiresAt: recv.expiresAt ? new Date(recv.expiresAt) : null,
            },
          });
        }
      }
    }

    const refreshedItems = await this.prisma.purchaseOrderItem.findMany({
      where: { purchaseOrderId: po.id },
    });
    const allReceived = refreshedItems.every(
      (i) => Number(i.quantityReceived) >= Number(i.quantityOrdered),
    );
    const nextStatus = allReceived ? 'received' : 'partially_received';

    const updatedPo = await this.prisma.purchaseOrder.update({
      where: { id: po.id },
      data: {
        status: nextStatus,
        ...(allReceived && { receivedAt: new Date() }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
      include: { items: true, supplier: true },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'purchasing.po.received',
      entityType: 'purchase_order',
      entityId: po.id,
      metadata: { status: nextStatus, itemsReceived: dto.items.length },
    });

    return updatedPo;
  }

  async getInventoryValuationReport(tenantId: string) {
    const ingredients = await this.prisma.ingredient.findMany({
      where: { tenantId, isActive: true },
      orderBy: { name: 'asc' },
    });

    const items = ingredients.map((i) => {
      const stock = Number(i.currentStock);
      const unitCost = Number(i.unitCost);
      const totalValue = Math.round(stock * unitCost * 100) / 100;
      return {
        ingredientId: i.id,
        name: i.name,
        sku: i.sku,
        unit: i.unit,
        currentStock: stock,
        reorderThreshold: Number(i.reorderThreshold),
        isLowStock: stock <= Number(i.reorderThreshold),
        unitCost,
        totalValue,
      };
    });

    const totalValuation =
      Math.round(items.reduce((sum, i) => sum + i.totalValue, 0) * 100) / 100;

    return {
      tenantId,
      currency: ingredients[0]?.currency ?? 'MWK',
      totalIngredients: items.length,
      lowStockCount: items.filter((i) => i.isLowStock).length,
      totalValuation,
      items,
    };
  }
}
