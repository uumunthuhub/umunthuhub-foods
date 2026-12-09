import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { MenuModule } from '../menu/menu.module.js';
import { DeliveryZonesModule } from '../delivery-zones/delivery-zones.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';

@Module({
  imports: [MenuModule, DeliveryZonesModule, InventoryModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}

