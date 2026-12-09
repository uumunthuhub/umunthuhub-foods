import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { CodPaymentProvider } from './providers/cod-payment.provider.js';
import { PaychanguPaymentProvider } from './providers/paychangu-payment.provider.js';
import { PaychanguDirectProvider } from './providers/paychangu-direct.provider.js';

@Module({
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    CodPaymentProvider,
    PaychanguPaymentProvider,
    PaychanguDirectProvider,
  ],
  exports: [PaymentsService, PaychanguPaymentProvider, PaychanguDirectProvider],
})
export class PaymentsModule {}

