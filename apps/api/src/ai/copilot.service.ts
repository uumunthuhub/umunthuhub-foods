import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AiService } from './ai.service.js';
import type {
  AskRestaurantAssistantDto,
  CustomerAssistantDto,
  GenerateMenuCopyDto,
  SearchRecommendationsDto,
} from './dto/ai.dto.js';

@Injectable()
export class CopilotService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AiService) private readonly aiService: AiService,
  ) {}

  /**
   * Approved read-only tool: fetches tenant-scoped order, item, and stock metrics.
   */
  async fetchTenantSalesSnapshot(tenantId: string, days = 7) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const [orders, ingredients] = await Promise.all([
      this.prisma.order.findMany({
        where: { tenantId, createdAt: { gte: since } },
        include: { items: true },
      }),
      this.prisma.ingredient.findMany({
        where: { tenantId, isActive: true },
      }),
    ]);

    const delivered = orders.filter((o) => o.status === 'delivered');
    const cancelled = orders.filter((o) => o.status === 'cancelled');
    const gmv =
      Math.round(
        delivered.reduce((sum, o) => sum + Number(o.totalAmount), 0) * 100,
      ) / 100;

    const itemCounts = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const order of delivered) {
      for (const item of order.items ?? []) {
        const prev = itemCounts.get(item.name) ?? {
          name: item.name,
          quantity: 0,
          revenue: 0,
        };
        prev.quantity += item.quantity;
        prev.revenue = Math.round((prev.revenue + Number(item.totalPrice)) * 100) / 100;
        itemCounts.set(item.name, prev);
      }
    }

    const topItems = Array.from(itemCounts.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const lowStockItems = ingredients
      .filter((i) => Number(i.currentStock) <= Number(i.reorderThreshold))
      .map((i) => ({
        id: i.id,
        name: i.name,
        currentStock: Number(i.currentStock),
        reorderThreshold: Number(i.reorderThreshold),
        unit: i.unit,
      }));

    return {
      tenantId,
      periodDays: days,
      totalOrders: orders.length,
      deliveredOrders: delivered.length,
      cancelledOrders: cancelled.length,
      gmv,
      currency: orders[0]?.currency ?? 'MWK',
      topItems,
      lowStockItems,
    };
  }

  async askRestaurantAssistant(
    tenantId: string,
    actorId: string | undefined,
    dto: AskRestaurantAssistantDto,
  ) {
    const snapshot = await this.fetchTenantSalesSnapshot(
      tenantId,
      dto.days ?? 7,
    );

    const groundedPrompt = [
      `Authorized Tenant Metrics (last ${snapshot.periodDays} days):`,
      JSON.stringify(snapshot),
      `Question: ${dto.question}`,
    ].join('\n');

    const aiRes = await this.aiService.complete(tenantId, actorId, {
      promptKey: 'restaurant.assistant',
      userPrompt: groundedPrompt,
    });

    const answer = aiRes.isFallback
      ? `Over the last ${snapshot.periodDays} days: ${snapshot.deliveredOrders} delivered orders (${snapshot.currency} ${snapshot.gmv}), ${snapshot.cancelledOrders} cancelled, and ${snapshot.lowStockItems.length} low-stock ingredient(s).`
      : aiRes.text;

    return {
      answer,
      groundedMetrics: snapshot,
      provider: aiRes.provider,
      model: aiRes.model,
      isFallback: aiRes.isFallback,
      latencyMs: aiRes.latencyMs,
    };
  }

  async getWeeklyPerformanceSummary(
    tenantId: string,
    actorId: string | undefined,
  ) {
    return this.askRestaurantAssistant(tenantId, actorId, {
      question:
        'Provide a concise weekly performance summary highlighting revenue, top dishes, cancellations, and low-stock risks.',
      days: 7,
    });
  }

  /**
   * Generates menu copy, tags, search keywords, and promo caption strictly from
   * owner-provided details. Enforces mandatory human review before publishing.
   */
  async generateMenuCopy(
    tenantId: string,
    actorId: string | undefined,
    dto: GenerateMenuCopyDto,
  ) {
    const ownerDetails = {
      itemName: dto.itemName,
      ingredients: dto.ingredients ?? [],
      declaredAllergens: dto.declaredAllergens ?? [],
      cuisine: dto.cuisine ?? 'Local',
      tone: dto.tone ?? 'warm',
    };

    const prompt = [
      'Generate JSON with keys: description (string), tags (string[]), searchKeywords (string[]), promoCaption (string).',
      'STRICT RULE: Use ONLY the owner-provided ingredients and declaredAllergens below. Do NOT invent any ingredients or allergens.',
      JSON.stringify(ownerDetails),
    ].join('\n');

    const aiRes = await this.aiService.complete(tenantId, actorId, {
      promptKey: 'menu.intelligence',
      userPrompt: prompt,
      requireJson: true,
    });

    const parsed =
      !aiRes.isFallback &&
      aiRes.structured &&
      !Array.isArray(aiRes.structured)
        ? aiRes.structured
        : null;

    const draft = {
      description:
        typeof parsed?.['description'] === 'string'
          ? parsed['description']
          : `${dto.itemName}${ownerDetails.ingredients.length ? ` prepared with ${ownerDetails.ingredients.join(', ')}` : ''}.`,
      tags: Array.isArray(parsed?.['tags'])
        ? (parsed['tags'] as string[])
        : [ownerDetails.cuisine, 'Fresh'].filter(Boolean),
      searchKeywords: Array.isArray(parsed?.['searchKeywords'])
        ? (parsed['searchKeywords'] as string[])
        : [dto.itemName, ...ownerDetails.ingredients].slice(0, 6),
      promoCaption:
        typeof parsed?.['promoCaption'] === 'string'
          ? parsed['promoCaption']
          : `Try our ${dto.itemName} today!`,
    };

    return {
      status: 'pending_review' as const,
      requiresHumanReview: true,
      draft,
      ownerProvided: ownerDetails,
      provider: aiRes.provider,
      model: aiRes.model,
      isFallback: aiRes.isFallback,
    };
  }

  /**
   * Customer Support & Ordering Assistant:
   * - Grounded in live order, payment, restaurant hours, and menu availability
   * - Rule-gated cancellations requiring explicit `confirmCancel: true`
   */
  async customerSupportAssistant(
    tenantId: string | undefined,
    customerId: string,
    dto: CustomerAssistantDto,
  ) {
    let orderContext: Record<string, unknown> | null = null;
    let proposedAction: Record<string, unknown> | null = null;
    let requiresConfirmation = false;
    let actionExecuted = false;

    if (dto.orderId) {
      const order = await this.prisma.order.findUnique({
        where: { id: dto.orderId },
        include: { payments: true },
      });
      if (order) {
        if (order.customerId !== customerId) {
          throw new ForbiddenException('Order not accessible by this customer');
        }
        const latestPayment = order.payments?.[0];
        orderContext = {
          id: order.id,
          status: order.status,
          totalAmount: Number(order.totalAmount),
          currency: order.currency,
          paymentMethod: latestPayment?.method ?? null,
          paymentStatus: latestPayment?.status ?? null,
        };

        const wantsCancel =
          Boolean(dto.confirmCancel) ||
          /\bcancel\b/i.test(dto.question);

        if (wantsCancel) {
          const isCancellable = ['incoming', 'accepted'].includes(order.status);
          if (!isCancellable) {
            proposedAction = {
              type: 'cancel_order',
              orderId: order.id,
              allowed: false,
              reason: `Order cannot be cancelled while in "${order.status}" status.`,
            };
          } else if (!dto.confirmCancel) {
            requiresConfirmation = true;
            proposedAction = {
              type: 'cancel_order',
              orderId: order.id,
              allowed: true,
              message: `Confirm cancellation of order ${order.id} (${order.currency} ${order.totalAmount})?`,
            };
          } else {
            await this.prisma.order.update({
              where: { id: order.id },
              data: {
                status: 'cancelled',
                cancelledAt: new Date(),
                cancelReason: 'Cancelled via Customer Support Assistant',
              },
            });
            orderContext['status'] = 'cancelled';
            actionExecuted = true;
            proposedAction = {
              type: 'cancel_order',
              orderId: order.id,
              allowed: true,
              executed: true,
            };
          }
        }
      }
    }

    let restaurantContext: Record<string, unknown> | null = null;
    if (dto.restaurantId) {
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: dto.restaurantId },
        include: { menuItems: { where: { isAvailable: true }, take: 15 } },
      });
      if (restaurant && (!tenantId || restaurant.tenantId === tenantId)) {
        restaurantContext = {
          id: restaurant.id,
          name: restaurant.name,
          isOpen: restaurant.isOpen,
          prepTimeAvg: restaurant.prepTimeAvg,
          deliveryFee: Number(restaurant.deliveryFee),
          availableMenuSample: restaurant.menuItems.map((m) => ({
            name: m.name,
            price: Number(m.price),
          })),
        };
      }
    }

    const aiRes = await this.aiService.complete(tenantId, customerId, {
      promptKey: 'support.assistant',
      userPrompt: JSON.stringify({
        question: dto.question,
        order: orderContext,
        restaurant: restaurantContext,
        proposedAction,
      }),
    });

    const fallbackAnswer = actionExecuted
      ? `Your order ${dto.orderId} has been cancelled.`
      : requiresConfirmation
        ? String(proposedAction?.['message'])
        : orderContext
          ? `Order ${orderContext['id']} is currently "${orderContext['status']}" (payment: ${orderContext['paymentStatus'] ?? 'pending'}).`
          : restaurantContext
            ? `${restaurantContext['name']} is currently ${restaurantContext['isOpen'] ? 'open' : 'closed'}.`
            : 'Please provide an order or restaurant ID so I can look up live details.';

    return {
      answer: aiRes.isFallback ? fallbackAnswer : aiRes.text,
      order: orderContext,
      restaurant: restaurantContext,
      requiresConfirmation,
      actionExecuted,
      proposedAction,
      isFallback: aiRes.isFallback,
    };
  }

  /**
   * Budget-aware, dietary-aware meal recommendations and natural-language search,
   * strictly grounded in live MenuItem availability and DB pricing.
   */
  async recommendAndSearchMenu(
    tenantId: string | undefined,
    actorId: string | undefined,
    dto: SearchRecommendationsDto,
  ) {
    const budgetMatch = dto.query.match(/\b(?:under|below|max)\s+(\d+(?:\.\d+)?)/i);
    const effectiveBudget =
      dto.maxBudget ?? (budgetMatch ? Number(budgetMatch[1]) : undefined);

    const liveItems = await this.prisma.menuItem.findMany({
      where: {
        ...(tenantId ? { tenantId } : {}),
        isAvailable: true,
        ...(effectiveBudget !== undefined && { price: { lte: effectiveBudget } }),
      },
      include: { restaurant: true },
      take: 100,
    });

    const tokens = dto.query
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length >= 2 && !['under', 'below', 'with', 'for', 'the', 'and'].includes(t));
    const dietary = (dto.dietaryFlags ?? []).map((d) => d.toLowerCase());

    const scored = liveItems
      .filter((item) => {
        if (!item.isAvailable) return false;
        if (effectiveBudget !== undefined && Number(item.price) > effectiveBudget) {
          return false;
        }
        return true;
      })
      .map((item) => {
        const haystack = `${item.name} ${item.description ?? ''}`.toLowerCase();
        let score = 0;
        for (const tok of tokens) {
          if (haystack.includes(tok)) score += 2;
        }
        for (const flag of dietary) {
          if (haystack.includes(flag)) score += 3;
        }
        return {
          id: item.id,
          tenantId: item.tenantId,
          restaurantId: item.restaurantId,
          restaurantName: item.restaurant?.name ?? null,
          name: item.name,
          description: item.description,
          price: Number(item.price),
          isAvailable: item.isAvailable,
          score,
        };
      })
      .sort((a, b) => b.score - a.score || a.price - b.price)
      .slice(0, dto.limit ?? 10);

    const aiRes = await this.aiService.complete(tenantId, actorId, {
      promptKey: 'menu.recommendations',
      userPrompt: JSON.stringify({
        query: dto.query,
        effectiveBudget,
        dietaryFlags: dto.dietaryFlags ?? [],
        groundedItems: scored.map((s) => ({
          name: s.name,
          price: s.price,
          restaurantName: s.restaurantName,
        })),
      }),
    });

    const summary = aiRes.isFallback
      ? scored.length > 0
        ? `Found ${scored.length} available item(s)${effectiveBudget !== undefined ? ` under ${effectiveBudget} MWK` : ''}: ${scored
            .slice(0, 3)
            .map((s) => `${s.name} (${s.price} MWK)`)
            .join(', ')}.`
        : 'No available menu items matched your criteria.'
      : aiRes.text;

    return {
      query: dto.query,
      effectiveBudget: effectiveBudget ?? null,
      summary,
      items: scored,
      isFallback: aiRes.isFallback,
    };
  }
}
