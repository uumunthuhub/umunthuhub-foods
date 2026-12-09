import { Module } from '@nestjs/common';
import { FinancialsController } from './financials.controller.js';
import { FinancialsService } from './financials.service.js';

@Module({
  controllers: [FinancialsController],
  providers: [FinancialsService],
  exports: [FinancialsService],
})
export class FinancialsModule {}
