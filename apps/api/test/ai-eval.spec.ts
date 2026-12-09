import { ForbiddenException, HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { AiService } from '../src/ai/ai.service.js';
import { CopilotService } from '../src/ai/copilot.service.js';
import { FallbackAiProvider } from '../src/ai/providers/fallback-ai.provider.js';
import { GeminiAiProvider } from '../src/ai/providers/gemini-ai.provider.js';
import { redactPiiAndSecrets } from '../src/ai/ai-redaction.util.js';

function makeEvalHarness(overrides?: { geminiConfigured?: boolean }) {
  const prisma = {
    aiPromptVersion: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    aiUsageLog: {
      create: vi.fn().mockResolvedValue({}),
      findMany: vi.fn().mockResolvedValue([]),
    },
    auditEvent: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    order: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      update: vi.fn(),
    },
    ingredient: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    restaurant: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    menuItem: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  };

  const config = {
    get: vi.fn((key: string) =>
      key === 'GEMINI_API_KEY' && overrides?.geminiConfigured
        ? 'eval-test-key'
        : undefined,
    ),
  } as unknown as ConfigService;

  const gemini = new GeminiAiProvider(config);
  const fallback = new FallbackAiProvider();
  const audit = { log: vi.fn() };
  const aiService = new AiService(prisma as never, gemini, fallback, audit as never);
  const copilot = new CopilotService(prisma as never, aiService);

  return { prisma, gemini, aiService, copilot };
}

describe('4.7 AI Evaluation Suite (Grounding, Tenant Isolation & Structured Output)', () => {
  describe('Grounding Golden Cases', () => {
    it('grounds Restaurant Assistant metrics strictly in live DB records', async () => {
      const { prisma, copilot } = makeEvalHarness();
      prisma.order.findMany.mockResolvedValue([
        {
          status: 'delivered',
          totalAmount: 18500,
          currency: 'MWK',
          items: [{ name: 'Nsima & Chambo', quantity: 3, totalPrice: 18500 }],
        },
      ]);
      prisma.ingredient.findMany.mockResolvedValue([
        { id: 'ing-1', name: 'Chambo', currentStock: 1, reorderThreshold: 4, unit: 'kg' },
      ]);

      const res = await copilot.askRestaurantAssistant('tenant-alpha', 'owner-1', {
        question: 'Weekly sales?',
      });

      expect(res.groundedMetrics.gmv).toBe(18500);
      expect(res.groundedMetrics.deliveredOrders).toBe(1);
      expect(res.groundedMetrics.lowStockItems[0]?.name).toBe('Chambo');
    });

    it('enforces mandatory human review and zero invented allergens in Menu Intelligence', async () => {
      const { copilot } = makeEvalHarness();
      const res = await copilot.generateMenuCopy('tenant-alpha', 'owner-1', {
        itemName: 'Grilled Tilapia',
        ingredients: ['Tilapia', 'Garlic', 'Lemon'],
        declaredAllergens: ['Fish'],
      });

      expect(res.requiresHumanReview).toBe(true);
      expect(res.status).toBe('pending_review');
      expect(res.ownerProvided.declaredAllergens).toEqual(['Fish']);
      expect(res.draft.description).not.toContain('Peanut');
    });

    it('excludes unavailable and over-budget items in Semantic Search', async () => {
      const { prisma, copilot } = makeEvalHarness();
      prisma.menuItem.findMany.mockResolvedValue([
        {
          id: 'ok-1',
          tenantId: 'tenant-alpha',
          restaurantId: 'r-1',
          name: 'Spicy Beans',
          description: 'Vegetarian spicy beans',
          price: 3500,
          isAvailable: true,
          restaurant: { name: 'Bistro' },
        },
        {
          id: 'too-pricey',
          tenantId: 'tenant-alpha',
          restaurantId: 'r-1',
          name: 'Spicy Lobster',
          description: 'Expensive dish',
          price: 25000,
          isAvailable: true,
          restaurant: { name: 'Bistro' },
        },
        {
          id: 'unavailable',
          tenantId: 'tenant-alpha',
          restaurantId: 'r-1',
          name: 'Spicy Tofu',
          description: 'Out of stock',
          price: 2500,
          isAvailable: false,
          restaurant: { name: 'Bistro' },
        },
      ]);

      const res = await copilot.recommendAndSearchMenu('tenant-alpha', 'cust-1', {
        query: 'spicy under 5000',
      });

      expect(res.items.map((i) => i.id)).toEqual(['ok-1']);
    });
  });

  describe('Tenant & Customer Isolation Golden Cases', () => {
    it('scopes sales snapshot, usage summary, and AI audit logs by tenantId', async () => {
      const { prisma, aiService, copilot } = makeEvalHarness();

      await copilot.fetchTenantSalesSnapshot('tenant-alpha', 7);
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId: 'tenant-alpha' }),
        }),
      );

      await aiService.getUsageSummary('tenant-alpha');
      expect(prisma.aiUsageLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId: 'tenant-alpha' } }),
      );

      await aiService.getAiAuditLogs('tenant-alpha');
      expect(prisma.auditEvent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId: 'tenant-alpha' }),
        }),
      );
    });

    it('blocks cross-customer order lookup in Customer Support Assistant', async () => {
      const { prisma, copilot } = makeEvalHarness();
      prisma.order.findUnique.mockResolvedValue({
        id: 'ord-secret',
        customerId: 'cust-other',
        status: 'incoming',
        totalAmount: 5000,
        currency: 'MWK',
        payments: [],
      });

      await expect(
        copilot.customerSupportAssistant('tenant-alpha', 'cust-attacker', {
          question: 'Cancel order',
          orderId: 'ord-secret',
          confirmCancel: true,
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Structured Output, Redaction & Rate-Limit Golden Cases', () => {
    it('returns valid structured JSON on fallback when upstream fails', async () => {
      const { gemini, aiService } = makeEvalHarness({ geminiConfigured: true });
      vi.spyOn(gemini, 'complete').mockRejectedValue(new Error('Invalid JSON'));

      const res = await aiService.complete('tenant-alpha', 'user-1', {
        promptKey: 'menu.intelligence',
        userPrompt: 'Describe item',
        requireJson: true,
      });

      expect(res.isFallback).toBe(true);
      expect(() => JSON.parse(res.text)).not.toThrow();
      expect(res.structured).toEqual(
        expect.objectContaining({ status: 'fallback' }),
      );
    });

    it('redacts PII and secrets and enforces per-tenant rate limits', () => {
      const redacted = redactPiiAndSecrets(
        'Email: user@mw.com, Phone: +265888112233, Key: AIzaSyTestKey123456789012345',
      );
      expect(redacted.sanitized).not.toContain('user@mw.com');
      expect(redacted.sanitized).not.toContain('+265888112233');
      expect(redacted.sanitized).not.toContain('AIzaSyTestKey');
      expect(redacted.redactedCount).toBe(3);

      const { aiService } = makeEvalHarness();
      aiService.enforceRateLimit('tenant-limit', 1);
      expect(() => aiService.enforceRateLimit('tenant-limit', 1)).toThrow(
        HttpException,
      );
    });
  });
});
