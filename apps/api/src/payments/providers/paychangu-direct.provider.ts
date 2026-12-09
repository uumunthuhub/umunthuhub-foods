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

interface DirectChargeInitResponse {
  status: string;
  message: string;
  data?: {
    charge_id?: string;
    status?: string;
    ref_id?: string;
  };
}

interface DirectChargeVerifyResponse {
  status: string;
  message: string;
  data?: {
    charge_id?: string;
    status?: string;
    amount?: number;
    currency?: string;
  };
}

/**
 * Paychangu Mobile Money Direct Charge adapter for Malawi regional rails:
 * - Airtel Money (`airtel_money`)
 * - TNM Mpamba (`tnm_mpamba`)
 *
 * Gated on `PAYCHANGU_SECRET_KEY` and operator reference IDs.
 */
@Injectable()
export class PaychanguDirectProvider implements PaymentProvider {
  readonly providerId = 'paychangu_mobile_money';
  readonly supportedMethods: PaymentMethod[] = ['mobile_money'];

  private readonly logger = new Logger(PaychanguDirectProvider.name);
  private readonly baseUrl = 'https://api.paychangu.com';

  constructor(private readonly config: ConfigService) {}

  private get secretKey(): string {
    return this.config.get<string>('PAYCHANGU_SECRET_KEY') ?? '';
  }

  isConfigured(): boolean {
    return this.secretKey.length > 0;
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.secretKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
  }

  async resolveOperatorRefId(
    operator: 'airtel_money' | 'tnm_mpamba',
  ): Promise<string | null> {
    const envOverride =
      operator === 'airtel_money'
        ? this.config.get<string>('PAYCHANGU_AIRTEL_OPERATOR_REF')
        : this.config.get<string>('PAYCHANGU_MPAMBA_OPERATOR_REF');
    if (envOverride) return envOverride;

    const resp = await fetch(`${this.baseUrl}/mobile-money/payments`, {
      method: 'GET',
      headers: this.headers(),
    });
    if (!resp.ok) return null;

    const json = (await resp.json()) as {
      data?: Array<{ ref_id?: string; short_code?: string; name?: string }>;
    };
    const keyword = operator === 'airtel_money' ? 'airtel' : 'mpamba';
    const match = (json.data ?? []).find((op) =>
      `${op.name ?? ''} ${op.short_code ?? ''}`.toLowerCase().includes(keyword),
    );
    return match?.ref_id ?? null;
  }

  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResult> {
    if (!this.isConfigured()) {
      return {
        status: 'failed',
        metadata: {
          error: 'Regional mobile money credentials (PAYCHANGU_SECRET_KEY) not configured',
        },
      };
    }

    const meta = (request.metadata ?? {}) as Record<string, string>;
    const operator =
      meta['operator'] === 'tnm_mpamba' ? 'tnm_mpamba' : 'airtel_money';
    const chargeId = request.idempotencyKey ?? `mmo_${request.transactionId}`;
    const operatorRefId =
      meta['operatorRefId'] ?? (await this.resolveOperatorRefId(operator));

    if (!operatorRefId) {
      return {
        status: 'failed',
        metadata: { error: `Operator reference not found for ${operator}` },
      };
    }

    const body = {
      mobile: meta['phone'] ?? '',
      mobile_money_operator_ref_id: operatorRefId,
      amount: String(request.amount),
      charge_id: chargeId,
      email: meta['email'] ?? undefined,
      first_name: meta['firstName'] ?? undefined,
      last_name: meta['lastName'] ?? undefined,
    };

    this.logger.log(
      `Initiating ${operator} Direct Charge for order ${request.orderId}, chargeId=${chargeId}`,
    );

    const resp = await fetch(`${this.baseUrl}/mobile-money/payments/initialize`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(body),
    });

    const json = (await resp.json()) as DirectChargeInitResponse;
    if (!resp.ok || json.status !== 'success') {
      return {
        status: 'failed',
        metadata: { error: json.message, operator, raw: json },
      };
    }

    return {
      status: 'pending',
      externalRef: json.data?.charge_id ?? chargeId,
      metadata: {
        operator,
        chargeId: json.data?.charge_id ?? chargeId,
        operatorRefId,
      },
    };
  }

  async verify(externalRef: string): Promise<PaymentVerifyResult> {
    const resp = await fetch(
      `${this.baseUrl}/mobile-money/payments/${externalRef}/verify`,
      {
        method: 'GET',
        headers: this.headers(),
      },
    );
    const json = (await resp.json()) as DirectChargeVerifyResponse;
    if (!resp.ok || json.status !== 'success') {
      return { status: 'failed', externalRef, metadata: { error: json.message } };
    }

    const rawStatus = json.data?.status;
    const status: PaymentVerifyResult['status'] =
      rawStatus === 'success' || rawStatus === 'successful'
        ? 'captured'
        : rawStatus === 'failed'
          ? 'failed'
          : rawStatus === 'cancelled'
            ? 'cancelled'
            : 'pending';

    return { status, externalRef, metadata: { rawStatus, raw: json.data } };
  }

  async refund(
    externalRef: string,
    amount: number,
    currency: string,
    reason?: string,
  ): Promise<PaymentRefundResult> {
    return {
      status: 'failed',
      externalRef,
      metadata: {
        note: 'Mobile money direct-charge refunds must be reconciled via merchant dashboard.',
        amount,
        currency,
        reason,
      },
    };
  }
}
