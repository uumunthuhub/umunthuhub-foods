import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiService } from './ai.service.js';
import { redactPiiAndSecrets } from './ai-redaction.util.js';
import { GeminiAiProvider } from './providers/gemini-ai.provider.js';
import { FallbackAiProvider } from './providers/fallback-ai.provider.js';

function makePrisma() {
  return {
    aiPromptVersion: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    aiUsageLog: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    auditEvent: {
      findMany: vi.fn(),
    },
  };
}

describe('AiService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let gemini: GeminiAiProvider;
  let fallback: FallbackAiProvider;
  let service: AiService;
  const audit = { log: vi.fn() };

  beforeEach(() => {
    vi.restoreAllMocks();
    prisma = makePrisma();
    const config = {
      get: vi.fn((key: string) =>
        key === 'GEMINI_API_KEY' ? 'test-gemini-key' : undefined,
      ),
    } as unknown as ConfigService;
    gemini = new GeminiAiProvider(config);
    fallback = new FallbackAiProvider();
    service = new AiService(prisma as never, gemini, fallback, audit as never);
  });

  it('executes active prompt version via Gemini and logs usage', async () => {
    prisma.aiPromptVersion.findFirst.mockResolvedValue({
      key: 'menu.intel',
      version: 2,
      systemPrompt: 'Generate concise menu copy.',
      model: 'gemini-2.5-flash',
    });
    vi.spyOn(gemini, 'complete').mockResolvedValue({
      text: '{"title":"Peri-Peri Chicken"}',
      structured: { title: 'Peri-Peri Chicken' },
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      promptTokens: 50,
      completionTokens: 20,
      totalTokens: 70,
      estimatedCostUsd: 0.00002,
      isFallback: false,
    });

    const res = await service.complete('tenant-1', 'user-1', {
      promptKey: 'menu.intel',
      userPrompt: 'Describe Peri-Peri Chicken',
      requireJson: true,
    });

    expect(res.isFallback).toBe(false);
    expect(res.promptVersion).toBe(2);
    expect(res.structured).toEqual({ title: 'Peri-Peri Chicken' });
    expect(prisma.aiUsageLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 'tenant-1',
          status: 'success',
          totalTokens: 70,
        }),
      }),
    );
  });

  it('gracefully falls back when provider throws an error', async () => {
    prisma.aiPromptVersion.findFirst.mockResolvedValue(null);
    vi.spyOn(gemini, 'complete').mockRejectedValue(new Error('Upstream timeout'));

    const res = await service.complete('tenant-1', 'user-1', {
      promptKey: 'support.assistant',
      userPrompt: 'Where is my order?',
      requireJson: true,
    });

    expect(res.isFallback).toBe(true);
    expect(res.provider).toBe('fallback');
    expect(prisma.aiUsageLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'fallback' }),
      }),
    );
  });

  it('aggregates tenant-scoped AI usage summary', async () => {
    prisma.aiUsageLog.findMany.mockResolvedValue([
      { totalTokens: 100, estimatedCostUsd: 0.0001, status: 'success' },
      { totalTokens: 0, estimatedCostUsd: 0, status: 'fallback' },
    ]);

    const summary = await service.getUsageSummary('tenant-1');
    expect(summary.requestsCount).toBe(2);
    expect(summary.fallbackCount).toBe(1);
    expect(summary.totalTokens).toBe(100);
  });

  it('redacts emails, Malawi phone numbers, and secrets before AI dispatch', async () => {
    const redaction = redactPiiAndSecrets(
      'Contact john@example.com or +265999123456 with Bearer secret123',
    );
    expect(redaction.sanitized).toBe(
      'Contact [REDACTED_EMAIL] or [REDACTED_PHONE] with [REDACTED_SECRET]',
    );
    expect(redaction.redactedCount).toBe(3);

    prisma.aiPromptVersion.findFirst.mockResolvedValue(null);
    const spy = vi.spyOn(gemini, 'complete').mockResolvedValue({
      text: 'ok',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      promptTokens: 10,
      completionTokens: 5,
      totalTokens: 15,
      estimatedCostUsd: 0.00001,
      isFallback: false,
    });

    const res = await service.complete('tenant-1', 'user-1', {
      promptKey: 'support',
      userPrompt: 'Customer email is alice@test.mw',
    });

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        userPrompt: 'Customer email is [REDACTED_EMAIL]',
      }),
    );
    expect(res.redactedCount).toBe(1);
  });

  it('enforces per-tenant rate limits without blocking other tenants', () => {
    service.enforceRateLimit('tenant-a', 2);
    service.enforceRateLimit('tenant-a', 2);
    expect(() => service.enforceRateLimit('tenant-a', 2)).toThrow(HttpException);

    expect(() => service.enforceRateLimit('tenant-b', 2)).not.toThrow();
  });

  it('scopes AI audit logs to tenantId', async () => {
    prisma.auditEvent.findMany.mockResolvedValue([]);
    await service.getAiAuditLogs('tenant-1');
    expect(prisma.auditEvent.findMany).toHaveBeenCalledWith({
      where: {
        tenantId: 'tenant-1',
        entityType: { in: ['ai_prompt', 'ai_tool'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  });
});
