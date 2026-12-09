import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { RequirePermissions } from "../auth/decorators/permissions.decorator.js";
import { Permission } from "../auth/permissions.js";
import { TenantContextService } from "../common/tenant/tenant-context.service.js";
import { MarketingService } from "./marketing.service.js";
import {
  ApplyReferralDto,
  CreatePromotionDto,
  RedeemPointsDto,
  TrackAbandonedCartDto,
  ValidatePromoCodeDto,
} from "./dto/marketing.dto.js";

@ApiTags("marketing")
@ApiBearerAuth()
@Controller("marketing")
export class MarketingController {
  constructor(
    @Inject(MarketingService)
    private readonly marketingService: MarketingService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.MenuWrite)
  @Post("promotions")
  @ApiOperation({ summary: "Create a tenant promo code" })
  createPromotion(@Req() req: any, @Body() dto: CreatePromotionDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.createPromotion(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get("promotions")
  @ApiOperation({ summary: "List promotions for the current tenant" })
  listPromotions() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.listPromotions(tenantId);
  }

  @RequirePermissions(Permission.MenuWrite)
  @Patch("promotions/:id/toggle")
  @ApiOperation({ summary: "Toggle promotion active status" })
  @ApiParam({ name: "id", description: "Promotion UUID" })
  togglePromotion(@Param("id") id: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.togglePromotion(id, tenantId);
  }

  @RequirePermissions(Permission.OrderCreate)
  @Post("promotions/validate")
  @ApiOperation({ summary: "Validate a promo code and compute discount" })
  validatePromo(@Req() req: any, @Body() dto: ValidatePromoCodeDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.validatePromoCode(
      tenantId,
      dto.code,
      dto.subtotal,
      req.user.id,
    );
  }

  @RequirePermissions(Permission.OrderRead)
  @Get("loyalty/me")
  @ApiOperation({
    summary: "Get or initialize my loyalty account for current tenant",
  })
  getMyLoyalty(@Req() req: any) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.getOrCreateLoyaltyAccount(
      tenantId,
      req.user.id,
    );
  }

  @RequirePermissions(Permission.OrderCreate)
  @Post("loyalty/redeem")
  @ApiOperation({ summary: "Redeem loyalty points" })
  redeemPoints(@Req() req: any, @Body() dto: RedeemPointsDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.redeemPoints(
      tenantId,
      req.user.id,
      dto.points,
      dto.description,
    );
  }

  @RequirePermissions(Permission.OrderCreate)
  @Post("loyalty/referral")
  @ApiOperation({ summary: "Apply a friend referral code for bonus points" })
  applyReferral(@Req() req: any, @Body() dto: ApplyReferralDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.applyReferralCode(
      tenantId,
      req.user.id,
      dto.referralCode,
    );
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Get("segments")
  @ApiOperation({
    summary: "Get customer loyalty & referral segmentation summary",
  })
  getSegments() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.getCustomerSegments(tenantId);
  }

  @RequirePermissions(Permission.OrderCreate)
  @Post("abandoned-carts")
  @ApiOperation({ summary: "Track or update an open cart for recovery" })
  trackCart(@Req() req: any, @Body() dto: TrackAbandonedCartDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.upsertAbandonedCart(
      tenantId,
      req.user.id,
      dto,
    );
  }

  @RequirePermissions(Permission.OrderManage)
  @Get("abandoned-carts")
  @ApiOperation({ summary: "List abandoned carts for current tenant" })
  listAbandonedCarts() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.listAbandonedCarts(tenantId);
  }

  @RequirePermissions(Permission.OrderManage)
  @Post("abandoned-carts/:id/recover")
  @ApiOperation({ summary: "Send an abandoned-cart recovery reminder" })
  @ApiParam({ name: "id", description: "AbandonedCart UUID" })
  recoverCart(@Req() req: any, @Param("id") id: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.marketingService.triggerCartRecovery(
      id,
      tenantId,
      req.user?.id,
    );
  }
}
