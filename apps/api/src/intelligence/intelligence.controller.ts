import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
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
import { IntelligenceService } from "./intelligence.service.js";
import {
  ForecastQueryDto,
  AppealRiskCaseDto,
  ReviewRiskCaseDto,
  RiskAssessmentQueryDto,
  RiskCaseListQueryDto,
  RetentionDeliveryQueryDto,
} from "./dto/intelligence.dto.js";

@ApiTags("predictive-intelligence")
@ApiBearerAuth()
@Controller("intelligence")
export class IntelligenceController {
  constructor(
    @Inject(IntelligenceService)
    private readonly intelligenceService: IntelligenceService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.FinancialsRead)
  @Get("forecast/demand")
  @ApiOperation({
    summary: "Get statistical day-of-week demand & order-volume forecast",
  })
  forecastDemand(@Query() query: ForecastQueryDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.intelligenceService.forecastOrderDemand(tenantId, query);
  }

  @RequirePermissions(Permission.MenuRead)
  @Get("predictions/stock-shortages")
  @ApiOperation({
    summary:
      "Predict ingredient depletion and surface manager-reviewable reorder suggestions",
  })
  predictStockShortages(@Query("lookbackDays") lookbackDays?: string) {
    const tenantId = this.tenantCtx.getTenantId()!;
    const days = lookbackDays ? Number(lookbackDays) : 14;
    return this.intelligenceService.predictIngredientShortages(
      tenantId,
      Number.isFinite(days) && days > 0 ? days : 14,
    );
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Get("retention-delivery")
  @ApiOperation({
    summary:
      "Analyze customer retention indicators and delivery SLA bottlenecks",
  })
  analyzeRetentionAndDelivery(@Query() query: RetentionDeliveryQueryDto) {
    const tenantId = this.tenantCtx.requireTenantId();
    return this.intelligenceService.analyzeRetentionAndDelivery(
      tenantId,
      query,
    );
  }

  @RequirePermissions(Permission.RiskReview)
  @Get("risk-assessment")
  @ApiOperation({
    summary:
      "Detect unusual refund, order, and promo-attempt patterns for human review",
  })
  assessRisk(@Query() query: RiskAssessmentQueryDto) {
    const tenantId = this.tenantCtx.requireTenantId();
    return this.intelligenceService.assessTenantRisk(
      tenantId,
      query.lookbackDays ?? 30,
    );
  }

  @RequirePermissions(Permission.RiskReview)
  @Get("risk-cases")
  @ApiOperation({ summary: "List risk cases for the current tenant" })
  listRiskCases(@Query() query: RiskCaseListQueryDto) {
    const tenantId = this.tenantCtx.requireTenantId();
    return this.intelligenceService.listRiskCases(tenantId, query);
  }

  @RequirePermissions(Permission.OrderRead)
  @Get("risk-cases/mine")
  @ApiOperation({
    summary: "List risk cases belonging to the authenticated customer",
  })
  listMyRiskCases(@Req() req: any) {
    const tenantId = this.tenantCtx.requireTenantId();
    return this.intelligenceService.listMyRiskCases(tenantId, req.user.id);
  }

  @RequirePermissions(Permission.RiskReview)
  @Patch("risk-cases/:caseId/review")
  @ApiOperation({ summary: "Clear or escalate a risk case after human review" })
  @ApiParam({ name: "caseId", description: "Risk case UUID" })
  reviewRiskCase(
    @Req() req: any,
    @Param("caseId") caseId: string,
    @Body() dto: ReviewRiskCaseDto,
  ) {
    const tenantId = this.tenantCtx.requireTenantId();
    return this.intelligenceService.reviewRiskCase(
      caseId,
      tenantId,
      req.user.id,
      dto.decision,
      dto.note,
    );
  }

  @RequirePermissions(Permission.OrderRead)
  @Post("risk-cases/:caseId/appeal")
  @ApiOperation({ summary: "Submit an appeal for a customer risk case" })
  @ApiParam({ name: "caseId", description: "Risk case UUID" })
  appealRiskCase(
    @Req() req: any,
    @Param("caseId") caseId: string,
    @Body() dto: AppealRiskCaseDto,
  ) {
    const tenantId = this.tenantCtx.requireTenantId();
    return this.intelligenceService.appealRiskCase(
      caseId,
      tenantId,
      req.user.id,
      dto.reason,
    );
  }

  @RequirePermissions(Permission.PlatformAdmin)
  @Get("platform-bi")
  @ApiOperation({
    summary:
      "Aggregate platform-wide revenue, commission, growth, and exception summaries",
  })
  getPlatformAdminBi(@Query("lookbackDays") lookbackDays?: string) {
    const parsed = lookbackDays ? Number(lookbackDays) : 30;
    return this.intelligenceService.getPlatformAdminBiSummary(
      Number.isFinite(parsed) && parsed > 0 ? parsed : 30,
    );
  }
}
