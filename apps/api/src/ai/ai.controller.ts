import {
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../auth/decorators/permissions.decorator.js';
import { Permission } from '../auth/permissions.js';
import { TenantContextService } from '../common/tenant/tenant-context.service.js';
import { AiService } from './ai.service.js';
import { CopilotService } from './copilot.service.js';
import {
  AskRestaurantAssistantDto,
  CustomerAssistantDto,
  GenerateAiDto,
  GenerateMenuCopyDto,
  SearchRecommendationsDto,
  UpsertPromptVersionDto,
} from './dto/ai.dto.js';

@ApiTags('ai-copilot')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(
    @Inject(AiService) private readonly aiService: AiService,
    @Inject(CopilotService) private readonly copilotService: CopilotService,
    @Inject(TenantContextService)
    private readonly tenantCtx: TenantContextService,
  ) {}

  @RequirePermissions(Permission.AiCopilotUse)
  @Post('complete')
  @ApiOperation({ summary: 'Execute a versioned AI prompt with structured fallback' })
  complete(@Req() req: any, @Body() dto: GenerateAiDto) {
    const tenantId = this.tenantCtx.getTenantId();
    return this.aiService.complete(tenantId ?? undefined, req.user?.id, dto);
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Get('usage')
  @ApiOperation({ summary: 'Get tenant-scoped AI token and cost usage summary' })
  getUsage() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.aiService.getUsageSummary(tenantId);
  }

  @RequirePermissions(Permission.AuditRead)
  @Get('audit')
  @ApiOperation({ summary: 'Get tenant-scoped AI action audit logs' })
  getAuditLogs() {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.aiService.getAiAuditLogs(tenantId);
  }

  @RequirePermissions(Permission.PlatformAdmin)
  @Post('prompts')
  @ApiOperation({ summary: 'Create or update a versioned AI system prompt' })
  upsertPrompt(@Body() dto: UpsertPromptVersionDto) {
    return this.aiService.upsertPromptVersion(dto);
  }

  @RequirePermissions(Permission.AiCopilotUse)
  @Get('prompts')
  @ApiOperation({ summary: 'List AI prompt versions' })
  listPrompts(@Query('key') key?: string) {
    return this.aiService.listPromptVersions(key);
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Post('assistant/ask')
  @ApiOperation({ summary: 'Ask the tenant-scoped AI Restaurant Assistant' })
  askAssistant(@Req() req: any, @Body() dto: AskRestaurantAssistantDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.copilotService.askRestaurantAssistant(
      tenantId,
      req.user?.id,
      dto,
    );
  }

  @RequirePermissions(Permission.FinancialsRead)
  @Get('assistant/weekly-summary')
  @ApiOperation({ summary: 'Get grounded weekly restaurant performance summary' })
  weeklySummary(@Req() req: any) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.copilotService.getWeeklyPerformanceSummary(
      tenantId,
      req.user?.id,
    );
  }

  @RequirePermissions(Permission.MenuWrite)
  @Post('menu-intelligence')
  @ApiOperation({
    summary: 'Generate menu copy, tags, and keywords (requires human review before publish)',
  })
  generateMenuCopy(@Req() req: any, @Body() dto: GenerateMenuCopyDto) {
    const tenantId = this.tenantCtx.getTenantId()!;
    return this.copilotService.generateMenuCopy(tenantId, req.user?.id, dto);
  }

  @RequirePermissions(Permission.AiCopilotUse)
  @Post('support/ask')
  @ApiOperation({
    summary: 'Customer support & ordering assistant with rule-gated cancellations',
  })
  askSupport(@Req() req: any, @Body() dto: CustomerAssistantDto) {
    const tenantId = this.tenantCtx.getTenantId();
    return this.copilotService.customerSupportAssistant(
      tenantId ?? undefined,
      req.user.id,
      dto,
    );
  }

  @RequirePermissions(Permission.MenuRead)
  @Post('recommendations/search')
  @ApiOperation({
    summary: 'Budget-aware, dietary-aware semantic menu search & recommendations',
  })
  recommendAndSearch(@Req() req: any, @Body() dto: SearchRecommendationsDto) {
    const tenantId = this.tenantCtx.getTenantId();
    return this.copilotService.recommendAndSearchMenu(
      tenantId ?? undefined,
      req.user?.id,
      dto,
    );
  }
}
