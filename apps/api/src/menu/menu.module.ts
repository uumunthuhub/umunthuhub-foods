import { Module } from '@nestjs/common';
import { MenuController } from './menu.controller.js';
import { MenuCategoriesService } from './menu-categories.service.js';
import { MenuItemsService } from './menu-items.service.js';

@Module({
  controllers: [MenuController],
  providers: [MenuCategoriesService, MenuItemsService],
  exports: [MenuCategoriesService, MenuItemsService],
})
export class MenuModule {}

