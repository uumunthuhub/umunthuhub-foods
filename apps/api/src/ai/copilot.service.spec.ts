import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CopilotService } from './copilot.service.js';

function makePrisma() {
  return {
    order: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    ingredient: { findMany: vi.fn() },
    restaurant: { findUnique: vi.fn() },
    menuItem: { findMany: vi.fn() },
  };
}

describe('CopilotService (AI Restaurant Assistant)', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let aiService: { complete: ReturnType<typeof vi.fn> };
  let copilot: CopilotService;

  beforeEach(() => {
    prisma = makePrisma();
    aiService = { complete: vi.fn() };
    copilot = new CopilotService(prisma as never, aiService as never);
  });

  it('grounds restaurant Q&A strictly in tenant-scoped DB metrics', async () => {
    prisma.order.findMany.mockResolvedValue([
      {
        status: 'delivered',
        totalAmount: 12000,
        currency: 'MWK',
        items: [{ name: 'Chambo & Nsima', quantity: 2, totalPrice: 12000 }],
      },
      {
        status: 'cancelled',
        totalAmount: 3000,
        currency: 'MWK',
        items: [],
      },
    ]);
    prisma.ingredient.findMany.mockResolvedValue([
      {
        id: 'ing-1',
        name: 'Chambo',
        currentStock: 2,
        reorderThreshold: 5,
        unit: 'kg',
      },
    ]);
    aiService.complete.mockResolvedValue({
      text: 'You delivered 1 order worth MWK 12,000. Chambo is low in stock.',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      isFallback: false,
      latencyMs: 120,
    });

    const res = await copilot.askRestaurantAssistant('tenant-1', 'owner-1', {
      question: 'How did we do this week?',
      days: 7,
    });

    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-1' }),
      }),
    );
    expect(res.groundedMetrics.gmv).toBe(12000);
    expect(res.groundedMetrics.lowStockItems).toHaveLength(1);
    expect(res.answer).toContain('12,000');
  });

  it('returns a deterministic weekly summary when AI falls back', async () => {
    prisma.order.findMany.mockResolvedValue([
      { status: 'delivered', totalAmount: 8500, currency: 'MWK', items: [] },
    ]);
    prisma.ingredient.findMany.mockResolvedValue([]);
    aiService.complete.mockResolvedValue({
      text: 'fallback',
      provider: 'fallback',
      model: 'deterministic-fallback-v1',
      isFallback: true,
      latencyMs: 2,
    });

    const summary = await copilot.getWeeklyPerformanceSummary('tenant-1', 'owner-1');
    expect(summary.isFallback).toBe(true);
    expect(summary.answer).toContain('1 delivered orders');
    expect(summary.answer).toContain('8500');
  });

  it('generates menu copy draft with mandatory human review and no invented allergens', async () => {
    aiService.complete.mockResolvedValue({
      text: '{}',
      structured: null,
      provider: 'fallback',
      model: 'deterministic-fallback-v1',
      isFallback: true,
    });

    const res = await copilot.generateMenuCopy('tenant-1', 'owner-1', {
      itemName: 'Grilled Chambo',
      ingredients: ['Lake Chambo', 'Lemon'],
      declaredAllergens: ['Fish'],
      cuisine: 'Malawian',
    });

    expect(res.status).toBe('pending_review');
    expect(res.requiresHumanReview).toBe(true);
    expect(res.draft.description).toContain('Lake Chambo, Lemon');
    expect(res.ownerProvided.declaredAllergens).toEqual(['Fish']);
  });

  it('requires explicit confirmation before cancelling an incoming order', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'ord-1',
      customerId: 'cust-1',
      status: 'incoming',
      totalAmount: 5500,
      currency: 'MWK',
      payments: [{ method: 'cod', status: 'pending' }],
    });
    aiService.complete.mockResolvedValue({
      text: 'fallback',
      isFallback: true,
    });

    const first = await copilot.customerSupportAssistant('tenant-1', 'cust-1', {
      question: 'Please cancel my order',
      orderId: 'ord-1',
    });

    expect(first.requiresConfirmation).toBe(true);
    expect(first.actionExecuted).toBe(false);
    expect(prisma.order.update).not.toHaveBeenCalled();

    const confirmed = await copilot.customerSupportAssistant('tenant-1', 'cust-1', {
      question: 'Confirm cancel',
      orderId: 'ord-1',
      confirmCancel: true,
    });

    expect(confirmed.actionExecuted).toBe(true);
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'ord-1' },
        data: expect.objectContaining({ status: 'cancelled' }),
      }),
    );
  });

  it('blocks cancellation when order is already cooking', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'ord-1',
      customerId: 'cust-1',
      status: 'cooking',
      totalAmount: 5500,
      currency: 'MWK',
      payments: [],
    });
    aiService.complete.mockResolvedValue({ text: 'fallback', isFallback: true });

    const res = await copilot.customerSupportAssistant('tenant-1', 'cust-1', {
      question: 'Cancel my order',
      orderId: 'ord-1',
      confirmCancel: true,
    });

    expect(res.actionExecuted).toBe(false);
    expect(res.proposedAction).toEqual(
      expect.objectContaining({ allowed: false }),
    );
    expect(prisma.order.update).not.toHaveBeenCalled();
  });

  it('returns budget-aware and availability-grounded menu recommendations', async () => {
    prisma.menuItem.findMany.mockResolvedValue([
      {
        id: 'mi-1',
        tenantId: 'tenant-1',
        restaurantId: 'rest-1',
        name: 'Spicy Veggie Bowl',
        description: 'Fresh spicy grilled vegetables',
        price: 4500,
        isAvailable: true,
        restaurant: { name: 'Green Bistro' },
      },
      {
        id: 'mi-2',
        tenantId: 'tenant-1',
        restaurantId: 'rest-1',
        name: 'Wagyu Steak',
        description: 'Premium steak',
        price: 15000,
        isAvailable: true,
        restaurant: { name: 'Green Bistro' },
      },
      {
        id: 'mi-3',
        tenantId: 'tenant-1',
        restaurantId: 'rest-1',
        name: 'Sold Out Salad',
        description: 'Spicy salad',
        price: 3000,
        isAvailable: false,
        restaurant: { name: 'Green Bistro' },
      },
    ]);
    aiService.complete.mockResolvedValue({ text: 'fallback', isFallback: true });

    const res = await copilot.recommendAndSearchMenu('tenant-1', 'cust-1', {
      query: 'spicy meal under 5000',
    });

    expect(res.effectiveBudget).toBe(5000);
    expect(res.items).toHaveLength(1);
    expect(res.items[0].id).toBe('mi-1');
    expect(res.summary).toContain('Spicy Veggie Bowl');
  });
});
