import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator.js';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { PaymentsService } from './payments.service.js';
import {
  InitiateCodPaymentDto,
  InitiateMobileMoneyDto,
  InitiatePaychanguPaymentDto,
  MarkCodCollectedDto,
  type PaychanguWebhookPayload,
  RequestRefundDto,
  DecideRefundDto,
  ReconcileRefundDto,
} from './dto/payment.dto.js';

@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(
    @Inject(PaymentsService) private readonly paymentsService: PaymentsService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  /** Customer: initiate Cash-on-Delivery payment for an order */
  @ApiBearerAuth()
  @RequirePermissions(Permission.OrderCreate)
  @Post('orders/:orderId/payment/cod')
  @ApiOperation({ summary: 'Initiate Cash-on-Delivery payment for an order' })
  @ApiParam({ name: 'orderId', description: 'Order UUID' })
  @ApiResponse({ status: 201, description: 'COD payment initiated' })
  initiateCod(
    @Req() req: any,
    @Param('orderId') orderId: string,
    @Body() dto: Omit<InitiateCodPaymentDto, 'orderId'>,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.paymentsService.initiateCod(req.user.id, tenantId, {
      ...dto,
      orderId,
    });
  }

  /** Rider / Staff: mark COD payment as collected */
  @ApiBearerAuth()
  @RequirePermissions(Permission.OrderManage)
  @Patch('payments/:transactionId/cod/collect')
  @ApiOperation({ summary: 'Mark COD payment as collected by rider' })
  @ApiParam({ name: 'transactionId', description: 'Payment transaction UUID' })
  @ApiResponse({ status: 200, description: 'COD payment marked collected' })
  markCodCollected(
    @Req() req: any,
    @Param('transactionId') transactionId: string,
    @Body() dto: MarkCodCollectedDto,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.paymentsService.markCodCollected(
      transactionId,
      req.user.id,
      tenantId,
      dto,
    );
  }

  /** Customer: initiate Paychangu hosted-checkout session for an order */
  @ApiBearerAuth()
  @RequirePermissions(Permission.OrderCreate)
  @Post('orders/:orderId/payment/paychangu')
  @ApiOperation({ summary: 'Initiate Paychangu checkout payment for an order' })
  @ApiParam({ name: 'orderId', description: 'Order UUID' })
  @ApiResponse({ status: 201, description: 'Paychangu checkout URL returned' })
  initiatePaychangu(
    @Req() req: any,
    @Param('orderId') orderId: string,
    @Body() dto: Omit<InitiatePaychanguPaymentDto, 'orderId'>,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.paymentsService.initiatePaychangu(
      req.user.id,
      tenantId,
      req.user.email,
      { ...dto, orderId },
    );
  }

  /** Customer: initiate regional Mobile Money Direct Charge (Airtel Money / TNM Mpamba) */
  @ApiBearerAuth()
  @RequirePermissions(Permission.OrderCreate)
  @Post('orders/:orderId/payment/mobile-money')
  @ApiOperation({ summary: 'Initiate Airtel Money or TNM Mpamba payment for an order' })
  @ApiParam({ name: 'orderId', description: 'Order UUID' })
  initiateMobileMoney(
    @Req() req: any,
    @Param('orderId') orderId: string,
    @Body() dto: Omit<InitiateMobileMoneyDto, 'orderId'>,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.paymentsService.initiateMobileMoney(
      req.user.id,
      tenantId,
      req.user.email,
      { ...dto, orderId },
    );
  }

  /** Staff/Admin: list refunds for the current tenant */
  @ApiBearerAuth()
  @RequirePermissions(Permission.FinancialsRead)
  @Get('payments/refunds')
  @ApiOperation({ summary: 'List refund requests for current tenant' })
  listRefunds(
    @Query('status') status?: string,
    @Query('transactionId') transactionId?: string,
  ) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.paymentsService.listRefunds(tenantId, { status, transactionId });
  }

  /** Staff/Admin: get payment reconciliation & settlement summary */
  @ApiBearerAuth()
  @RequirePermissions(Permission.FinancialsRead)
  @Get('payments/reconciliation')
  @ApiOperation({ summary: 'Get payment reconciliation summary for current tenant' })
  getReconciliationSummary() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.paymentsService.getReconciliationSummary(tenantId);
  }

  /** Customer / Staff: verify a Paychangu transaction with Paychangu API */
  @ApiBearerAuth()
  @RequirePermissions(Permission.OrderRead)
  @Get('payments/:transactionId/verify')
  @ApiOperation({ summary: 'Verify Paychangu payment transaction status' })
  @ApiParam({ name: 'transactionId', description: 'Payment transaction UUID' })
  verifyPaychangu(@Param('transactionId') transactionId: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.paymentsService.verifyPaychangu(transactionId, tenantId);
  }

  /** List all payment transactions for an order */
  @ApiBearerAuth()
  @RequirePermissions(Permission.OrderRead)
  @Get('orders/:orderId/payments')
  @ApiOperation({ summary: 'List payment transactions for an order' })
  @ApiParam({ name: 'orderId', description: 'Order UUID' })
  findByOrder(@Param('orderId') orderId: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.paymentsService.findByOrder(orderId, tenantId);
  }

  /** Customer requests a full or partial refund; an authorized tenant owner must approve it. */
  @ApiBearerAuth()
  @RequirePermissions(Permission.OrderCancel)
  @Post('payments/:transactionId/refunds')
  @ApiOperation({ summary: 'Request a full or partial payment refund' })
  requestRefund(
    @Req() req: any,
    @Param('transactionId') transactionId: string,
    @Body() dto: RequestRefundDto,
  ) {
    return this.paymentsService.requestRefund(
      transactionId, req.user.id, this.tenantCtx.getTenantId()!, dto,
    );
  }

  /** Tenant owner/platform admin approves or rejects a pending refund. */
  @ApiBearerAuth()
  @RequirePermissions(Permission.RefundApprove)
  @Patch('payments/refunds/:refundId/decision')
  @ApiOperation({ summary: 'Approve or reject a refund request' })
  decideRefund(
    @Req() req: any,
    @Param('refundId') refundId: string,
    @Body() dto: DecideRefundDto,
  ) {
    return this.paymentsService.decideRefund(
      refundId, req.user.id, this.tenantCtx.getTenantId()!, dto,
    );
  }

  /** Record the outcome and provider reference for dashboard-processed refunds. */
  @ApiBearerAuth()
  @RequirePermissions(Permission.RefundApprove)
  @Patch('payments/refunds/:refundId/reconciliation')
  @ApiOperation({ summary: 'Reconcile a manual provider refund' })
  reconcileRefund(
    @Req() req: any,
    @Param('refundId') refundId: string,
    @Body() dto: ReconcileRefundDto,
  ) {
    return this.paymentsService.reconcileRefund(
      refundId, req.user.id, this.tenantCtx.getTenantId()!, dto,
    );
  }

  /** Paychangu webhook callback (public, verified via HMAC-SHA256 signature) */
  @Public()
  @Post('payments/webhook/paychangu')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Paychangu webhook receiver (HMAC verified)' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  handlePaychanguWebhook(
    @Body() payload: PaychanguWebhookPayload,
    @Headers('signature') standardSignature?: string,
    @Headers('x-paychangu-signature') legacySignature?: string,
  ) {
    const signature =
      standardSignature ?? legacySignature ?? payload.signature ?? '';
    return this.paymentsService.handlePaychanguWebhook(payload, signature);
  }
}

