import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  PaymentInitiateRequest,
  PaymentInitiateResult,
  PaymentMethod,
  PaymentProvider,
  PaymentRefundResult,
  PaymentVerifyResult,
} from '../payment-provider.interface.js';

/** Shape of the Paychangu Standard Checkout initiate-payment API response */
interface PaychanguInitiateResponse {
  status: string;
  message: string;
  data?: {
    event?: string;
    checkout_url?: string;
    payment_url?: string;
    tx_ref?: string;
    data?: {
      tx_ref?: string;
      currency?: string;
      amount?: number;
      mode?: string;
      status?: string;
    };
  };
}

/** Shape of the Paychangu verify-payment API response */
interface PaychanguVerifyResponse {
  status: string;
  message: string;
  data?: {
    tx_ref?: string;
    status?: string;
    amount?: number;
    currency?: string;
  };
}

@Injectable()
export class PaychanguPaymentProvider implements PaymentProvider {
  readonly providerId = 'paychangu';
  readonly supportedMethods: PaymentMethod[] = ['paychangu', 'mobile_money', 'card', 'bank_transfer'];

  private readonly logger = new Logger(PaychanguPaymentProvider.name);
  private readonly baseUrl = 'https://api.paychangu.com';

  constructor(private readonly config: ConfigService) {}

  private get secretKey(): string {
    return this.config.get<string>('PAYCHANGU_SECRET_KEY') ?? '';
  }

  private get webhookSecret(): string {
    return (
      this.config.get<string>('PAYCHANGU_WEBHOOK_SECRET') ??
      this.secretKey
    );
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.secretKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
  }

  /**
   * Initiates a Paychangu hosted-checkout payment session.
   * Returns the checkout URL in `metadata.paymentUrl` for the controller
   * to return to the client for redirect.
   *
   * `request.metadata` must include:
   *   - `returnUrl` (string)  — redirect after success
   *   - `callbackUrl` (string) — IPN / redirect on completion
   *   - `email` (string, optional)
   *   - `firstName` (string, optional)
   *   - `lastName` (string, optional)
   */
  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResult> {
    const meta = (request.metadata ?? {}) as Record<string, string>;
    const txRef = request.idempotencyKey ?? `pcg_${request.transactionId}`;

    const body = {
      amount: request.amount,
      currency: request.currency,
      tx_ref: txRef,
      callback_url: meta['callbackUrl'] ?? '',
      return_url: meta['returnUrl'] ?? '',
      email: meta['email'] ?? undefined,
      first_name: meta['firstName'] ?? undefined,
      last_name: meta['lastName'] ?? undefined,
    };

    this.logger.log(`Initiating Paychangu payment for order ${request.orderId}, txRef=${txRef}`);

    const resp = await fetch(`${this.baseUrl}/payment`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(body),
    });

    const json = (await resp.json()) as PaychanguInitiateResponse;

    if (!resp.ok || json.status !== 'success') {
      this.logger.warn(`Paychangu initiate failed: ${json.message}`);
      return {
        status: 'failed',
        metadata: { error: json.message, raw: json },
      };
    }

    const resolvedTxRef =
      json.data?.data?.tx_ref ?? json.data?.tx_ref ?? txRef;
    const checkoutUrl =
      json.data?.checkout_url ?? json.data?.payment_url;

    return {
      status: 'pending',
      externalRef: resolvedTxRef,
      metadata: {
        paymentUrl: checkoutUrl,
        checkoutUrl,
        txRef: resolvedTxRef,
      },
    };
  }

  /**
   * Verifies a transaction with Paychangu by its tx_ref.
   * Always re-queries Paychangu — never trust the webhook payload alone.
   */
  async verify(externalRef: string): Promise<PaymentVerifyResult> {
    this.logger.log(`Verifying Paychangu payment: txRef=${externalRef}`);

    const resp = await fetch(`${this.baseUrl}/verify-payment/${externalRef}`, {
      method: 'GET',
      headers: this.headers(),
    });

    const json = (await resp.json()) as PaychanguVerifyResponse;

    if (!resp.ok || json.status !== 'success') {
      this.logger.warn(`Paychangu verify failed: ${json.message}`);
      return { status: 'failed', externalRef, metadata: { error: json.message } };
    }

    const paychanguStatus = json.data?.status;
    const internalStatus: PaymentVerifyResult['status'] =
      paychanguStatus === 'success' || paychanguStatus === 'successful'
        ? 'captured'
        : paychanguStatus === 'failed'
          ? 'failed'
          : paychanguStatus === 'cancelled'
            ? 'cancelled'
            : 'pending';

    return {
      status: internalStatus,
      externalRef,
      metadata: { paychanguStatus, raw: json.data },
    };
  }

  /**
   * Paychangu does not support programmatic refunds via the public API yet.
   * Refunds must be initiated through the merchant dashboard.
   */
  async refund(
    externalRef: string,
    amount: number,
    currency: string,
    reason?: string,
  ): Promise<PaymentRefundResult> {
    this.logger.warn(
      `Paychangu refunds are manual. txRef=${externalRef}, amount=${amount} ${currency}, reason=${reason ?? 'none'}`,
    );
    // Return a 'failed' stub so the caller knows to handle this manually.
    return {
      status: 'failed',
      externalRef,
      metadata: {
        note: 'Paychangu refunds must be processed via the merchant dashboard.',
        amount,
        currency,
        reason,
      },
    };
  }

  /**
   * Verifies the HMAC-SHA256 signature on an incoming Paychangu webhook.
   * Returns `true` if the signature is valid, `false` otherwise.
   */
  async verifyWebhookSignature(payload: string, signature: string): Promise<boolean> {
    if (!this.webhookSecret || !signature) {
      return false;
    }
    const { createHmac, timingSafeEqual } = await import('node:crypto');
    const expected = createHmac('sha256', this.webhookSecret)
      .update(payload)
      .digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    const signatureBuf = Buffer.from(signature, 'utf8');
    if (expectedBuf.length !== signatureBuf.length) {
      return false;
    }
    return timingSafeEqual(expectedBuf, signatureBuf);
  }
}

