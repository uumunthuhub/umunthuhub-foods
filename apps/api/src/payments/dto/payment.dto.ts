import { IsNotEmpty, IsNumber, IsOptional, IsString, IsUrl, IsUUID, IsIn, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InitiateCodPaymentDto {
  @ApiProperty({ example: 'uuid-of-order' })
  @IsNotEmpty()
  @IsUUID()
  orderId: string;

  @ApiPropertyOptional({ example: 'idem-order-123' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @ApiPropertyOptional({ example: 'Customer paying cash at gate' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class MarkCodCollectedDto {
  @ApiPropertyOptional({ example: 5500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  amountCollected?: number;

  @ApiPropertyOptional({ example: 'Collected in full by rider' })
  @IsOptional()
  @IsString()
  note?: string;
}

/** Initiate a Paychangu hosted-checkout session for an order */
export class InitiatePaychanguPaymentDto {
  @ApiProperty({ example: 'uuid-of-order' })
  @IsNotEmpty()
  @IsUUID()
  orderId: string;

  @ApiProperty({ example: 'https://yourapp.com/payment/success' })
  @IsNotEmpty()
  @IsUrl({ require_tld: false })
  returnUrl: string;

  @ApiProperty({ example: 'https://yourapp.com/payment/cancel' })
  @IsNotEmpty()
  @IsUrl({ require_tld: false })
  callbackUrl: string;

  @ApiPropertyOptional({ example: 'idem-paychangu-order-123' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  /** Customer first name for Paychangu checkout page */
  @ApiPropertyOptional({ example: 'John' })
  @IsOptional()
  @IsString()
  firstName?: string;

  /** Customer last name for Paychangu checkout page */
  @ApiPropertyOptional({ example: 'Banda' })
  @IsOptional()
  @IsString()
  lastName?: string;
}

/** Response after initiating a Paychangu checkout session */
export class PaychanguCheckoutResponseDto {
  @ApiProperty({ description: 'Redirect the customer to this URL to complete payment' })
  paymentUrl: string;

  @ApiProperty({ description: 'Internal transaction record ID' })
  transactionId: string;

  @ApiProperty({ description: 'Unique tx_ref sent to Paychangu for verification' })
  txRef: string;
}

/** Paychangu webhook payload (sent by Paychangu on status change) */
export interface PaychanguWebhookPayload {
  event: string;
  data: {
    tx_ref: string;
    status: string;
    amount: number;
    currency: string;
    customer?: {
      email?: string;
      first_name?: string;
      last_name?: string;
    };
  };
  signature?: string;
}



export class RequestRefundDto {
  @ApiPropertyOptional({ example: 2500, description: 'Omit to request the remaining refundable balance' })
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  amount?: number;

  @ApiProperty({ example: 'Order was cancelled before preparation' })
  @IsNotEmpty()
  @IsString()
  reason: string;

  @ApiPropertyOptional({ example: 'refund-order-uuid-1' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class DecideRefundDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsNotEmpty()
  @IsIn(['approve', 'reject'])
  decision: 'approve' | 'reject';

  @ApiPropertyOptional({ example: 'Approved after cancellation review' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class ReconcileRefundDto {
  @ApiProperty({ enum: ['succeeded', 'failed'] })
  @IsNotEmpty()
  @IsIn(['succeeded', 'failed'])
  outcome: 'succeeded' | 'failed';

  @ApiProperty({ example: 'merchant-dashboard-refund-123' })
  @IsNotEmpty()
  @IsString()
  providerRef: string;

  @ApiPropertyOptional({ example: 'Refund confirmed in merchant dashboard' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class InitiateMobileMoneyDto {
  @ApiProperty({ example: 'uuid-of-order' })
  @IsNotEmpty()
  @IsUUID()
  orderId: string;

  @ApiProperty({ enum: ['airtel_money', 'tnm_mpamba'] })
  @IsNotEmpty()
  @IsIn(['airtel_money', 'tnm_mpamba'])
  operator: 'airtel_money' | 'tnm_mpamba';

  @ApiProperty({ example: '0999123456' })
  @IsNotEmpty()
  @IsString()
  phone: string;

  @ApiPropertyOptional({ example: 'idem-mmo-order-123' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
