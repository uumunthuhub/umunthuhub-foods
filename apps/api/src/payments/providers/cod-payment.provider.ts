import { Injectable } from '@nestjs/common';
import type {
  PaymentInitiateRequest,
  PaymentInitiateResult,
  PaymentMethod,
  PaymentProvider,
  PaymentRefundResult,
  PaymentVerifyResult,
} from '../payment-provider.interface.js';

@Injectable()
export class CodPaymentProvider implements PaymentProvider {
  readonly providerId = 'cash_on_delivery';
  readonly supportedMethods: PaymentMethod[] = ['cod'];

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResult> {
    return {
      status: 'pending',
      externalRef: `cod_${request.orderId}`,
      metadata: {
        requiresCollectionOnDelivery: true,
        amount: request.amount,
        currency: request.currency,
      },
    };
  }

  async verify(externalRef: string): Promise<PaymentVerifyResult> {
    return {
      status: 'pending',
      externalRef,
      metadata: { note: 'Cash on delivery is verified upon rider collection' },
    };
  }

  async refund(
    externalRef: string,
    amount: number,
    currency: string,
    reason?: string,
  ): Promise<PaymentRefundResult> {
    return {
      status: 'refunded',
      externalRef,
      metadata: { amount, currency, reason: reason ?? 'COD order cancelled/refunded' },
    };
  }
}

