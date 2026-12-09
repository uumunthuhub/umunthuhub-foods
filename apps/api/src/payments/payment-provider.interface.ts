export type PaymentMethod = 'cod' | 'mobile_money' | 'card' | 'bank_transfer' | 'paychangu';

export type PaymentStatus =
  | 'pending'
  | 'authorized'
  | 'captured'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'cancelled';

export type LedgerEntryType =
  | 'charge_initiated'
  | 'authorized'
  | 'captured'
  | 'cod_collected'
  | 'failed'
  | 'refund'
  | 'refund_requested'
  | 'refund_rejected'
  | 'refund_failed'
  | 'cancelled';

export interface PaymentInitiateRequest {
  transactionId: string;
  orderId: string;
  tenantId: string;
  amount: number;
  currency: string;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentInitiateResult {
  status: PaymentStatus;
  externalRef?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentVerifyResult {
  status: PaymentStatus;
  externalRef?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentRefundResult {
  status: 'refunded' | 'partially_refunded' | 'failed';
  externalRef?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentProvider {
  readonly providerId: string;
  readonly supportedMethods: PaymentMethod[];

  initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResult>;
  verify(externalRef: string): Promise<PaymentVerifyResult>;
  refund(
    externalRef: string,
    amount: number,
    currency: string,
    reason?: string,
  ): Promise<PaymentRefundResult>;
}

