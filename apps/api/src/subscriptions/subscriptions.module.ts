import { Global, Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module.js';
import { SubscriptionsController } from './subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions.service.js';
import { EntitlementGuard } from './entitlement.guard.js';

@Global()
@Module({
  imports: [PaymentsModule],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, EntitlementGuard],
  exports: [SubscriptionsService, EntitlementGuard],
})
export class SubscriptionsModule {}
