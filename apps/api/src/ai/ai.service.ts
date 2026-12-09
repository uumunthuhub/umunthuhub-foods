import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { GeminiAiProvider } from './providers/gemini-ai.provider.js';
import { FallbackAiProvider } from './providers/fallback-ai.provider.js';
import { redactPiiAndSecrets } from './ai-redaction.util.js';
import type { GenerateAiDto, UpsertPromptVersionDto } from './dto/ai.dto.js';

const DEFAULT_SYSTEM_PROMPT =
  'You are FoodOps Copilot for Umunthuhub Foods. Answer strictly from authorized tenant context without inventing prices, products, or allergens.';
const DEFAULT_RATE_LIMIT_PER_MIN = 30;
const RATE_WINDOW_MS = 60_000;

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly tenantWindowTimestamps = new Map<string, number[]>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(GeminiAiProvider) private readonly geminiProvider: GeminiAiProvider,
    @Inject(FallbackAiProvider)
    private readonly fallbackProvider: FallbackAiProvider,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  async complete(
    tenantId: string | undefined,
    actorId: string | undefined,
    dto: GenerateAiDto,
  ) {
    this.enforceRateLimit(tenantId ?? 'global');
    const redaction = redactPiiAndSecrets(dto.userPrompt);
    const sanitizedPrompt = redaction.sanitized;

    const startedAt = Date.now();
    const activePrompt = await this.prisma.aiPromptVersion.findFirst({
      where: { key: dto.promptKey, isActive: true },
      orderBy: { version: 'desc' },
    });

    const systemPrompt = activePrompt?.systemPrompt ?? DEFAULT_SYSTEM_PROMPT;
    const promptVersion = activePrompt?.version ?? 1;
    const targetModel = dto.model ?? activePrompt?.model;

    let result;
    let status: 'success' | 'fallback' = 'success';

    if (this.geminiProvider.isConfigured()) {
      try {
        result = await this.geminiProvider.complete({
          systemPrompt,
          userPrompt: sanitizedPrompt,
          model: targetModel,
          requireJson: dto.requireJson,
        });
      } catch (err) {
        this.logger.warn(
          `AI provider failed, falling back: ${err instanceof Error ? err.message : String(err)}`,
        );
        result = await this.fallbackProvider.complete({
          systemPrompt,
          userPrompt: sanitizedPrompt,
          requireJson: dto.requireJson,
        });
        status = 'fallback';
      }
    } else {
      result = await this.fallbackProvider.complete({
        systemPrompt,
        userPrompt: sanitizedPrompt,
        requireJson: dto.requireJson,
      });
      status = 'fallback';
    }

    const latencyMs = Date.now() - startedAt;

    await this.prisma.aiUsageLog.create({
      data: {
        tenantId: tenantId ?? null,
        actorId: actorId ?? null,
        promptKey: dto.promptKey,
        promptVersion,
        provider: result.provider,
        model: result.model,
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
        totalTokens: result.totalTokens,
        estimatedCostUsd: result.estimatedCostUsd,
        latencyMs,
        status,
        metadata: {
          requireJson: Boolean(dto.requireJson),
          redactedCount: redaction.redactedCount,
          redactedTypes: redaction.redactedTypes,
        } as Prisma.InputJsonValue,
      },
    });

    await this.auditService?.log({
      tenantId,
      actorId,
      action: 'ai.completion',
      entityType: 'ai_prompt',
      entityId: dto.promptKey,
      metadata: {
        provider: result.provider,
        model: result.model,
        status,
        totalTokens: result.totalTokens,
        redactedCount: redaction.redactedCount,
      },
    });

    return {
      ...result,
      promptKey: dto.promptKey,
      promptVersion,
      latencyMs,
      redactedCount: redaction.redactedCount,
    };
  }

  enforceRateLimit(
    tenantKey: string,
    limitPerMinute = DEFAULT_RATE_LIMIT_PER_MIN,
  ): void {
    const now = Date.now();
    const recent = (this.tenantWindowTimestamps.get(tenantKey) ?? []).filter(
      (ts) => now - ts < RATE_WINDOW_MS,
    );
    if (recent.length >= limitPerMinute) {
      throw new HttpException(
        `AI rate limit exceeded (${limitPerMinute} requests/min) for tenant`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    this.tenantWindowTimestamps.set(tenantKey, recent);
  }

  async getAiAuditLogs(tenantId: string) {
    return this.prisma.auditEvent.findMany({
      where: {
        tenantId,
        entityType: { in: ['ai_prompt', 'ai_tool'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async upsertPromptVersion(dto: UpsertPromptVersionDto) {
    const existing = await this.prisma.aiPromptVersion.findFirst({
      where: { key: dto.key, version: dto.version },
    });

    if (dto.isActive !== false) {
      await this.prisma.aiPromptVersion.updateMany({
        where: { key: dto.key, isActive: true },
        data: { isActive: false },
      });
    }

    return existing
      ? this.prisma.aiPromptVersion.update({
          where: { id: existing.id },
          data: {
            systemPrompt: dto.systemPrompt,
            model: dto.model ?? existing.model,
            isActive: dto.isActive ?? true,
          },
        })
      : this.prisma.aiPromptVersion.create({
          data: {
            key: dto.key,
            version: dto.version,
            systemPrompt: dto.systemPrompt,
            model: dto.model ?? 'gemini-2.5-flash',
            isActive: dto.isActive ?? true,
          },
        });
  }

  async listPromptVersions(key?: string) {
    return this.prisma.aiPromptVersion.findMany({
      where: key ? { key } : undefined,
      orderBy: [{ key: 'asc' }, { version: 'desc' }],
    });
  }

  async getUsageSummary(tenantId: string) {
    const logs = await this.prisma.aiUsageLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const totalTokens = logs.reduce((sum, l) => sum + l.totalTokens, 0);
    const totalCostUsd =
      Math.round(
        logs.reduce((sum, l) => sum + Number(l.estimatedCostUsd), 0) * 1_000_000,
      ) / 1_000_000;

    return {
      tenantId,
      requestsCount: logs.length,
      fallbackCount: logs.filter((l) => l.status === 'fallback').length,
      totalTokens,
      totalCostUsd,
      recentLogs: logs.slice(0, 20),
    };
  }
}
