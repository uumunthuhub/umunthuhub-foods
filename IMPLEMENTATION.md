# IMPLEMENTATION.md — Umunthuhub Foods Phased Implementation Plan

This roadmap translates [Recommendations.md](./Recommendations.md) into an actionable, **one-feature-at-a-time** execution plan.

---

## Execution Protocol (Mandatory)

1. **One Feature at a Time**: Implement only one numbered feature (e.g., `0.1`, then `0.2`) per iteration.
2. **Per-Feature Verification Gate**: Before starting the next feature, you MUST complete:
   - **Thorough Checks**: Manual/automated functional verification + unit/integration tests (including tenant-isolation tests for backend features).
   - **Bug Fixes**: Fix every bug, edge case, or regression uncovered.
   - **Type & Lint Checks**: Run `pnpm type-check` and `pnpm lint` (plus any app-specific lint/test/build commands) and resolve all errors.
3. **Phase Exit Gate**: Do not advance to Phase $N+1$ until every feature in Phase $N$ passes its gate and the Phase $N$ **Exit Criteria** are satisfied.

### Standard Per-Feature Gate Checklist
- [ ] Feature implemented and scoped strictly to the target item
- [ ] Unit / integration / tenant-isolation tests written and passing
- [ ] Edge cases and bugs fixed
- [ ] `pnpm type-check` passes
- [ ] `pnpm lint` passes cleanly
- [ ] Affected app/package build succeeds

---

## Phase 0 — Product and Codebase Audit

**Goal**: Establish a clean baseline across existing frontend apps and shared packages before writing backend code.

- [x] **0.1 Audit Existing Applications & Packages**
  - Inventory screens, components, contexts, and `indexedDB.ts` demo data in `apps/customer`, `apps/admin`, `apps/customer-mobile`, `packages/ui`, and `packages/shared-types`.
  - Identify incomplete, duplicated, or demo-only functionality and fix any broken baseline lint/type/build issues.
  - Deliverable: [docs/phase-0-audit.md](./docs/phase-0-audit.md) (`packages/shared-types` and `packages/ui` pass `tsc --noEmit`).
- [x] **0.2 Define User Roles & End-to-End Workflows**
  - Document permissions and core flows for: Customer, Restaurant Owner, Restaurant Manager, Kitchen Staff, Rider, Platform Administrator, and Corporate Manager.
  - Deliverable: [docs/phase-0-roles-and-workflows.md](./docs/phase-0-roles-and-workflows.md).
- [x] **0.3 Domain Model, Tenant Boundaries & ADRs**
  - Document core entities, tenant/organization/branch boundaries, and Architecture Decision Records (including confirming Expo/React Native in `apps/customer-mobile` as the single mobile stack).
  - Deliverable: [docs/phase-0-domain-and-adrs.md](./docs/phase-0-domain-and-adrs.md).
- [x] **0.4 Coding Standards, CI Checks & UI-Kit Readiness**
  - Standardize lint, type-check, and test scripts across the monorepo.
  - Ensure `@umunthuhub/ui` and `@umunthuhub/shared-types` are cleanly structured for independent UI-kit licensing/release.
  - Deliverables: [docs/phase-0-standards-and-uikit.md](./docs/phase-0-standards-and-uikit.md), [packages/ui/README.md](./packages/ui/README.md).

**Phase 0 Exit Criteria**: Codebase assessment, role/workflow definitions, ADRs, domain model, and passing baseline `pnpm lint`, `pnpm type-check`, and `pnpm build` across existing apps.

---

## Phase 1 — Backend Foundation (`apps/api`)

**Goal**: Build the core multi-tenant NestJS + PostgreSQL + Prisma API so real orders can flow end-to-end with strict tenant isolation.

- [x] **1.1 Scaffold NestJS API (`apps/api`)**
  - Set up NestJS in `apps/api` with environment validation, global validation pipe, consistent error format, OpenAPI/Swagger docs, and `/health` endpoint.
  - Cleaned unused starter files (`app.controller.ts`, `app.controller.spec.ts`, `app.service.ts`), added `validateEnv` + `AllExceptionsFilter` + tests, and wired root `package.json` scripts.
- [x] **1.2 Database & Tenant Context Foundation**
  - Configure PostgreSQL + Prisma schema conventions, base audit/timestamp fields, and request-scoped tenant context enforcement.
  - Added [apps/api/prisma/schema.prisma](./apps/api/prisma/schema.prisma), `TenantContextService`, `TenantGuard`, `TenantModule`, and unit tests.
- [x] **1.3 Authentication & Account Lifecycle**
  - Implement user registration, login, token refresh, password reset, and session/account status handling.
  - Added [auth.dto.ts](./apps/api/src/auth/dto/auth.dto.ts), [auth.service.ts](./apps/api/src/auth/auth.service.ts), [auth.controller.ts](./apps/api/src/auth/auth.controller.ts), and [auth.service.spec.ts](./apps/api/src/auth/auth.service.spec.ts).
- [x] **1.4 Organizations, Tenants & Branches**
  - CRUD for organizations, tenants, branches, operating hours, and baseline white-label/regional settings (currency, locale, tax defaults).
  - Added [tenancy.dto.ts](./apps/api/src/tenancy/dto/tenancy.dto.ts), [tenancy.service.ts](./apps/api/src/tenancy/tenancy.service.ts), [tenancy.controller.ts](./apps/api/src/tenancy/tenancy.controller.ts), [tenancy.module.ts](./apps/api/src/tenancy/tenancy.module.ts), and [tenancy.service.spec.ts](./apps/api/src/tenancy/tenancy.service.spec.ts).
- [x] **1.5 Roles & Permissions (RBAC)**
  - Implement role-based access control guards and tenant-scoped authorization across all user personas.
  - Added [permissions.ts](./apps/api/src/auth/permissions.ts), [permissions.decorator.ts](./apps/api/src/auth/decorators/permissions.decorator.ts), [permissions.guard.ts](./apps/api/src/auth/guards/permissions.guard.ts), [permissions.guard.spec.ts](./apps/api/src/auth/guards/permissions.guard.spec.ts), and tenant membership role endpoints in `TenancyController`.
- [x] **1.6 Restaurant Profiles & Onboarding**
  - Restaurant profile management, approval/suspension workflows, and serviceability status.
  - Extended [schema.prisma](./apps/api/prisma/schema.prisma), [create-restaurant.dto.ts](./apps/api/src/restaurants/dto/create-restaurant.dto.ts), [onboarding-decision.dto.ts](./apps/api/src/restaurants/dto/onboarding-decision.dto.ts), [restaurants.service.ts](./apps/api/src/restaurants/restaurants.service.ts), [restaurants.controller.ts](./apps/api/src/restaurants/restaurants.controller.ts), and [restaurants.service.spec.ts](./apps/api/src/restaurants/restaurants.service.spec.ts).
- [x] **1.7 Menus, Categories, Products & Modifiers**
  - Tenant/branch-scoped menu catalog, categories, items, modifier groups, pricing, and availability toggles.
  - Added `tenantId` scoping to [menu-categories.service.ts](./apps/api/src/menu/menu-categories.service.ts), [menu-items.service.ts](./apps/api/src/menu/menu-items.service.ts), [menu.controller.ts](./apps/api/src/menu/menu.controller.ts), and availability toggle endpoint + tenant-isolation tests.
- [x] **1.8 Customer Profiles & Addresses**
  - Customer profile management, saved delivery addresses, and favourites.
  - Added `CustomerProfile` & `Address` models in [schema.prisma](./apps/api/prisma/schema.prisma), [customer.dto.ts](./apps/api/src/customers/dto/customer.dto.ts), [customers.service.ts](./apps/api/src/customers/customers.service.ts), [customers.controller.ts](./apps/api/src/customers/customers.controller.ts), [customers.module.ts](./apps/api/src/customers/customers.module.ts), and [customers.service.spec.ts](./apps/api/src/customers/customers.service.spec.ts).
- [x] **1.9 Order Creation & Lifecycle**
  - Backend-authoritative cart/order validation, pricing/tax calculation, order placement, and status transitions (pending, accepted, preparing, ready, completed, cancelled).
  - Added `Order` & `OrderItem` models in [schema.prisma](./apps/api/prisma/schema.prisma), [order.dto.ts](./apps/api/src/orders/dto/order.dto.ts), [orders.service.ts](./apps/api/src/orders/orders.service.ts), [orders.controller.ts](./apps/api/src/orders/orders.controller.ts), [orders.module.ts](./apps/api/src/orders/orders.module.ts), and [orders.service.spec.ts](./apps/api/src/orders/orders.service.spec.ts).
- [x] **1.10 Administrative Audit Events & Tenant Isolation Tests**
  - Record immutable audit events for admin/sensitive actions.
  - Add automated cross-tenant isolation test suite verifying zero cross-tenant reads/writes.
  - Added global [AuditModule](./apps/api/src/audit/audit.module.ts), [AuditService](./apps/api/src/audit/audit.service.ts), [AuditController](./apps/api/src/audit/audit.controller.ts), wired audit logging into auth, restaurant onboarding/approval, and order creation, and added [audit.service.spec.ts](./apps/api/src/audit/audit.service.spec.ts) + [tenant-isolation.spec.ts](./apps/api/test/tenant-isolation.spec.ts).
- [x] **1.11 Connect Frontends to Phase 1 API**
  - Incrementally replace `indexedDB.ts` demo flows in `apps/customer`, `apps/admin`, and `apps/customer-mobile` with live API calls using shared contracts in `@umunthuhub/shared-types`.
  - Added typed `UmunthuhubApiClient` + mappers in [api-client.ts](./packages/shared-types/src/api-client.ts), wired [apps/customer/lib/api.ts](./apps/customer/lib/api.ts), [apps/admin/lib/api.ts](./apps/admin/lib/api.ts), [apps/customer-mobile/src/services/api.ts](./apps/customer-mobile/src/services/api.ts), and integrated live API hydration/mutations with offline fallback in all three apps.

**Phase 1 Exit Criteria**: A customer can place an order, a restaurant can manage it, and an authorized administrator can oversee it via the NestJS API without cross-tenant data exposure. All tests, type-checks, lints, and builds pass.

---

## Phase 2 — Payments and Fulfilment

**Goal**: Complete order-to-delivery execution with reliable payment-state handling and regional readiness.

- [x] **2.1 Payment-Provider Abstraction & Cash-on-Delivery**
  - Define provider-agnostic payment interface, ledger/transaction states, and cash-on-delivery workflow.
  - Added `PaymentTransaction` and `PaymentLedgerEntry` models in [schema.prisma](./apps/api/prisma/schema.prisma), [payment-provider.interface.ts](./apps/api/src/payments/payment-provider.interface.ts), [CodPaymentProvider](./apps/api/src/payments/providers/cod-payment.provider.ts), [PaymentsService](./apps/api/src/payments/payments.service.ts), [PaymentsController](./apps/api/src/payments/payments.controller.ts), and [PaymentsModule](./apps/api/src/payments/payments.module.ts).
- [x] **2.2 Payment Initiation & Verified Webhooks**
  - Implement idempotent payment initiation, cryptographic webhook signature verification, and payment state reconciliation.
  - Added [PaychanguPaymentProvider](./apps/api/src/payments/providers/paychangu-payment.provider.ts) with hosted-checkout initiation (`POST /orders/:orderId/payment/paychangu`), HMAC-SHA256 webhook verification + server-side `verify-payment` re-query (`POST /payments/webhook/paychangu`), manual verification (`GET /payments/:transactionId/verify`), `PAYCHANGU_SECRET_KEY` in [env.validation.ts](./apps/api/src/common/config/env.validation.ts), and [payments.service.spec.ts](./apps/api/src/payments/payments.service.spec.ts).
- [x] **2.3 Regional Payment Integrations**
  - Integrate Airtel Money, TNM Mpamba, and card/bank providers (only as commercial approval and sandbox/prod credentials are available).
  - Added [PaychanguDirectProvider](./apps/api/src/payments/providers/paychangu-direct.provider.ts) (`airtel_money`, `tnm_mpamba` via Paychangu Mobile Money Direct Charge API, credential-gated on `PAYCHANGU_SECRET_KEY`), `POST /orders/:orderId/payment/mobile-money` in [PaymentsController](./apps/api/src/payments/payments.controller.ts), and `initiateMobileMoneyPayment` in [api-client.ts](./packages/shared-types/src/api-client.ts).
- [x] **2.4 Refunds & Reconciliation Workflows**
  - Support partial/full refunds, approval rules, and settlement/reconciliation tracking with audit trails.
  - Added `Refund` model in [schema.prisma](./apps/api/prisma/schema.prisma), refund request/decision/reconciliation/listing and reconciliation summary endpoints in [PaymentsController](./apps/api/src/payments/payments.controller.ts), [PaymentsService](./apps/api/src/payments/payments.service.ts), [api-client.ts](./packages/shared-types/src/api-client.ts), and unit/tenant-isolation tests in [payments.service.spec.ts](./apps/api/src/payments/payments.service.spec.ts).
- [x] **2.5 Delivery Zones & Fee Rules**
  - Configurable delivery zones, distance/flat fee rules, and serviceability checks at checkout.
  - Added `DeliveryZone` model in [schema.prisma](./apps/api/prisma/schema.prisma), [DeliveryZonesModule](./apps/api/src/delivery-zones/delivery-zones.module.ts), [DeliveryZonesService](./apps/api/src/delivery-zones/delivery-zones.service.ts), [DeliveryZonesController](./apps/api/src/delivery-zones/delivery-zones.controller.ts), checkout fee/serviceability integration in [OrdersService](./apps/api/src/orders/orders.service.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [delivery-zones.service.spec.ts](./apps/api/src/delivery-zones/delivery-zones.service.spec.ts).
- [x] **2.6 Rider Onboarding, Verification & Shifts**
  - Rider registration, document verification, availability/shift status, and earnings history.
  - Added `RiderProfile` and `RiderShift` models in [schema.prisma](./apps/api/prisma/schema.prisma), [RidersModule](./apps/api/src/riders/riders.module.ts), [RidersService](./apps/api/src/riders/riders.service.ts), [RidersController](./apps/api/src/riders/riders.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [riders.service.spec.ts](./apps/api/src/riders/riders.service.spec.ts).
- [x] **2.7 Delivery Assignment & Live Tracking**
  - Delivery job assignment, rider acceptance, pickup/drop-off status updates, and real-time location sharing via WebSockets.
  - Added `DeliveryJob` model in [schema.prisma](./apps/api/prisma/schema.prisma), [DeliveriesModule](./apps/api/src/deliveries/deliveries.module.ts), [DeliveriesService](./apps/api/src/deliveries/deliveries.service.ts), [DeliveriesController](./apps/api/src/deliveries/deliveries.controller.ts) (including SSE live tracking stream `/deliveries/orders/:orderId/stream`), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [deliveries.service.spec.ts](./apps/api/src/deliveries/deliveries.service.spec.ts).
- [x] **2.8 Notifications & Background Jobs**
  - Set up BullMQ + Redis queues for async order/delivery notifications (push, email, SMS, and WhatsApp Business where approved).
  - Added `NotificationLog` model in [schema.prisma](./apps/api/prisma/schema.prisma), `REDIS_URL` in [env.validation.ts](./apps/api/src/common/config/env.validation.ts), global [NotificationsModule](./apps/api/src/notifications/notifications.module.ts), [NotificationsService](./apps/api/src/notifications/notifications.service.ts), [NotificationsController](./apps/api/src/notifications/notifications.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [notifications.service.spec.ts](./apps/api/src/notifications/notifications.service.spec.ts).
- [x] **2.9 Operational Reporting & Outbound Webhooks**
  - Order/delivery/payment operational reports and signed webhooks for third-party integrations.
  - Added `WebhookSubscription` and `WebhookDeliveryLog` models in [schema.prisma](./apps/api/prisma/schema.prisma), [ReportingModule](./apps/api/src/reporting/reporting.module.ts), [ReportingService](./apps/api/src/reporting/reporting.service.ts), [ReportingController](./apps/api/src/reporting/reporting.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [reporting.service.spec.ts](./apps/api/src/reporting/reporting.service.spec.ts).

**Phase 2 Exit Criteria**: Complete, tested order-to-delivery workflows with reliable payment-state handling, verified callbacks, and real-time delivery updates.

---

## Phase 3 — Restaurant Operations

**Goal**: Enable pilot restaurants to run daily in-store, kitchen, inventory, and financial operations on the platform.

- [x] **3.1 Point of Sale (POS)**
  - Walk-in, collection, and online order entry, receipt generation, and cash/payment shift reconciliation.
  - Added `PosShift` model and `Order` POS fields in [schema.prisma](./apps/api/prisma/schema.prisma), [PosModule](./apps/api/src/pos/pos.module.ts), [PosService](./apps/api/src/pos/pos.service.ts), [PosController](./apps/api/src/pos/pos.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [pos.service.spec.ts](./apps/api/src/pos/pos.service.spec.ts).
- [x] **3.2 Kitchen Display System (KDS)**
  - Real-time kitchen order tickets, station routing, and preparation status updates.
  - Added `KdsTicket` model in [schema.prisma](./apps/api/prisma/schema.prisma), [KdsModule](./apps/api/src/kds/kds.module.ts), [KdsService](./apps/api/src/kds/kds.service.ts) (with RxJS SSE `/kds/stream`), [KdsController](./apps/api/src/kds/kds.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [kds.service.spec.ts](./apps/api/src/kds/kds.service.spec.ts).
- [x] **3.3 Ingredient Inventory & Wastage**
  - Ingredient-level stock tracking, manual adjustments, wastage recording, and reorder thresholds.
  - Added `Ingredient` and `StockMovement` models in [schema.prisma](./apps/api/prisma/schema.prisma), [InventoryModule](./apps/api/src/inventory/inventory.module.ts), [InventoryService](./apps/api/src/inventory/inventory.service.ts), [InventoryController](./apps/api/src/inventory/inventory.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [inventory.service.spec.ts](./apps/api/src/inventory/inventory.service.spec.ts).
- [x] **3.4 Recipes & Automatic Stock Deduction**
  - Link menu items/modifiers to ingredient recipes, automatic stock deduction on order, and expiry/batch tracking where needed.
  - Added `RecipeItem` and `IngredientBatch` models in [schema.prisma](./apps/api/prisma/schema.prisma), recipe/batch/FEFO auto-deduction methods in [InventoryService](./apps/api/src/inventory/inventory.service.ts) and [InventoryController](./apps/api/src/inventory/inventory.controller.ts), automatic order-creation deduction in [OrdersService](./apps/api/src/orders/orders.service.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and tests in [inventory.service.spec.ts](./apps/api/src/inventory/inventory.service.spec.ts).
- [x] **3.5 Suppliers & Purchase Orders**
  - Supplier directory, purchase order creation, goods receiving, and inventory valuation reports.
  - Added `Supplier`, `PurchaseOrder`, and `PurchaseOrderItem` models in [schema.prisma](./apps/api/prisma/schema.prisma), [PurchasingModule](./apps/api/src/purchasing/purchasing.module.ts), [PurchasingService](./apps/api/src/purchasing/purchasing.service.ts), [PurchasingController](./apps/api/src/purchasing/purchasing.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [purchasing.service.spec.ts](./apps/api/src/purchasing/purchasing.service.spec.ts).
- [x] **3.6 Marketing, Loyalty & Promotions**
  - Loyalty points, membership tiers, referral campaigns, promo codes, customer segmentation, and abandoned-cart recovery.
  - Added `Promotion`, `LoyaltyAccount`, `LoyaltyTransaction`, and `AbandonedCart` models in [schema.prisma](./apps/api/prisma/schema.prisma), [MarketingModule](./apps/api/src/marketing/marketing.module.ts), [MarketingService](./apps/api/src/marketing/marketing.service.ts), [MarketingController](./apps/api/src/marketing/marketing.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [marketing.service.spec.ts](./apps/api/src/marketing/marketing.service.spec.ts).
- [x] **3.7 Multi-Branch & Enterprise Operations**
  - Centralized vs. branch-specific menus, shared vs. branch inventory, inter-branch stock transfers, and branch comparison reports.
  - Added `BranchMenuOverride` and `StockTransfer` models in [schema.prisma](./apps/api/prisma/schema.prisma), [EnterpriseModule](./apps/api/src/enterprise/enterprise.module.ts), [EnterpriseService](./apps/api/src/enterprise/enterprise.service.ts), [EnterpriseController](./apps/api/src/enterprise/enterprise.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [enterprise.service.spec.ts](./apps/api/src/enterprise/enterprise.service.spec.ts).
- [x] **3.8 Financial & Settlement Reporting**
  - Commissions, rider payouts, restaurant settlements, configurable tax reporting, and exportable P&L/financial reports (clearly labeled when cost data is estimated).
  - Added `Settlement` model in [schema.prisma](./apps/api/prisma/schema.prisma), [FinancialsModule](./apps/api/src/financials/financials.module.ts), [FinancialsService](./apps/api/src/financials/financials.service.ts), [FinancialsController](./apps/api/src/financials/financials.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [financials.service.spec.ts](./apps/api/src/financials/financials.service.spec.ts).

**Phase 3 Exit Criteria**: Pilot restaurants can operate daily POS, KDS, inventory, promotions, multi-branch, and settlement workflows end-to-end.

---

## Phase 4 — FoodOps Copilot Foundations

**Goal**: Deliver low-risk, measurable, backend-only AI capabilities grounded in authorized tenant data.

- [x] **4.1 Centralized AI Service Layer**
  - Build NestJS AI module with provider abstraction, prompt/model versioning, structured output validation, and graceful fallback when providers are unavailable.
  - Added `AiPromptVersion` and `AiUsageLog` models in [schema.prisma](./apps/api/prisma/schema.prisma), `GEMINI_API_KEY`/`AI_MODEL` in [env.validation.ts](./apps/api/src/common/config/env.validation.ts), [AiModule](./apps/api/src/ai/ai.module.ts) with [GeminiAiProvider](./apps/api/src/ai/providers/gemini-ai.provider.ts) + [FallbackAiProvider](./apps/api/src/ai/providers/fallback-ai.provider.ts), [AiService](./apps/api/src/ai/ai.service.ts), [AiController](./apps/api/src/ai/ai.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [ai.service.spec.ts](./apps/api/src/ai/ai.service.spec.ts).
- [x] **4.2 AI Usage Metering, Rate Limits & Audit Controls**
  - Per-tenant token/cost accounting, fair-use rate limits, PII/secret redaction, and AI action audit logs.
  - Added [ai-redaction.util.ts](./apps/api/src/ai/ai-redaction.util.ts) (email, phone, secret, card redaction), per-tenant sliding-window rate limiting (`enforceRateLimit` -> 429) and `GET /ai/audit` in [AiService](./apps/api/src/ai/ai.service.ts) + [AiController](./apps/api/src/ai/ai.controller.ts), and tests in [ai.service.spec.ts](./apps/api/src/ai/ai.service.spec.ts).
- [x] **4.3 AI Restaurant Assistant**
  - Tenant-scoped natural-language business Q&A and weekly performance summaries using approved backend tools.
  - Added [CopilotService](./apps/api/src/ai/copilot.service.ts) (`fetchTenantSalesSnapshot`, `askRestaurantAssistant`, `getWeeklyPerformanceSummary`), `POST /ai/assistant/ask` and `GET /ai/assistant/weekly-summary` in [AiController](./apps/api/src/ai/ai.controller.ts), client methods in [api-client.ts](./packages/shared-types/src/api-client.ts), and [copilot.service.spec.ts](./apps/api/src/ai/copilot.service.spec.ts).
- [x] **4.4 AI Menu Intelligence**
  - Generate menu descriptions, tags, search keywords, and promo captions from owner-provided details with mandatory human review before publishing (no invented allergens/ingredients).
  - Added `GenerateMenuCopyDto` in [ai.dto.ts](./apps/api/src/ai/dto/ai.dto.ts), `generateMenuCopy` (enforcing `status: 'pending_review'` and `requiresHumanReview: true`) in [CopilotService](./apps/api/src/ai/copilot.service.ts), `POST /ai/menu-intelligence` in [AiController](./apps/api/src/ai/ai.controller.ts), client method in [api-client.ts](./packages/shared-types/src/api-client.ts), and tests in [copilot.service.spec.ts](./apps/api/src/ai/copilot.service.spec.ts).
- [x] **4.5 Customer Support & Ordering Assistant**
  - Live order status, menu, opening hours, and payment status lookup; rule-gated cancellations/modifications requiring explicit confirmation.
  - Added `CustomerAssistantDto` in [ai.dto.ts](./apps/api/src/ai/dto/ai.dto.ts), `customerSupportAssistant()` in [CopilotService](./apps/api/src/ai/copilot.service.ts), `POST /ai/support/ask` in [AiController](./apps/api/src/ai/ai.controller.ts), client method in [api-client.ts](./packages/shared-types/src/api-client.ts), and tests in [copilot.service.spec.ts](./apps/api/src/ai/copilot.service.spec.ts).
- [x] **4.6 Personalized Recommendations & Semantic Search**
  - Budget-aware, dietary-aware meal recommendations and natural-language search (`pgvector` where helpful), strictly grounded in live menu, price, and availability.
  - Added `SearchRecommendationsDto` in [ai.dto.ts](./apps/api/src/ai/dto/ai.dto.ts), `recommendAndSearchMenu()` in [CopilotService](./apps/api/src/ai/copilot.service.ts), `POST /ai/recommendations/search` in [AiController](./apps/api/src/ai/ai.controller.ts), client method in [api-client.ts](./packages/shared-types/src/api-client.ts), and tests in [copilot.service.spec.ts](./apps/api/src/ai/copilot.service.spec.ts).
- [x] **4.7 AI Evaluation Suite**
  - Golden evaluation datasets and regression tests for grounding, tenant isolation, and structured output compliance.
  - Added [ai-eval.spec.ts](./apps/api/test/ai-eval.spec.ts) covering grounding, mandatory human review, cross-tenant/cross-customer isolation, structured JSON fallback compliance, PII/secret redaction, and per-tenant rate limiting.

**Phase 4 Exit Criteria**: AI responses are grounded in authorized data, costs are measurable per tenant, consequential actions require confirmation, and evaluation tests pass.

---

## Phase 5 — Predictive Intelligence

**Goal**: Introduce statistical baselines and ML-assisted forecasting/analytics with explicit uncertainty and human-in-the-loop review.

- [x] **5.1 Demand & Order-Volume Forecasting**
  - Statistical baselines (day-of-week, seasonality, promos) with forecast confidence indicators; graduate to ML models only when sufficient clean history exists.
  - Added [IntelligenceModule](./apps/api/src/intelligence/intelligence.module.ts), [IntelligenceService](./apps/api/src/intelligence/intelligence.service.ts), [IntelligenceController](./apps/api/src/intelligence/intelligence.controller.ts), client method `getDemandForecast` in [api-client.ts](./packages/shared-types/src/api-client.ts), and [intelligence.service.spec.ts](./apps/api/src/intelligence/intelligence.service.spec.ts).
- [x] **5.2 Ingredient & Stock Shortage Predictions**
  - Predict ingredient depletion and surface manager-reviewable reorder suggestions.
  - Added `predictIngredientShortages()` in [IntelligenceService](./apps/api/src/intelligence/intelligence.service.ts), `GET /intelligence/predictions/stock-shortages` in [IntelligenceController](./apps/api/src/intelligence/intelligence.controller.ts), client method `getStockShortagePredictions` in [api-client.ts](./packages/shared-types/src/api-client.ts), and tests in [intelligence.service.spec.ts](./apps/api/src/intelligence/intelligence.service.spec.ts).
- [x] **5.3 Customer Retention & Delivery Bottleneck Analysis**
  - Churn indicators and delivery SLA/bottleneck diagnostics.
  - Added tenant-scoped retention cohorts, repeat-customer/churn rates, delivery SLA compliance, overdue-job counts, stage-duration bottleneck diagnostics, a validated API endpoint, shared API client method, and aggregate-query tests in the intelligence module.
- [x] **5.4 Risk & Abuse Detection**
  - Flag unusual refund requests, promo abuse, or suspicious ordering patterns with risk scores for human review, appeal, and audit (no automated bans).
- [x] **5.5 Umunthuhub Intelligence (Platform Admin BI)**
  - Aggregate platform-wide revenue, commission, growth, and exception summaries for authorized platform administrators.

**Phase 5 Exit Criteria**: Forecasting models are benchmarked against statistical baselines, display uncertainty, and risk workflows enforce human review.

---

## Phase 6 — SaaS and Enterprise Readiness

**Goal**: Productize the platform for multi-tenant SaaS, white-label licensing, and resilient production operations.

- [x] **6.1 Subscription Plans & Feature Entitlements**
  - Modular plan definitions, entitlement checks, and usage metering across tenants.
- [x] **6.2 SaaS Billing & Self-Serve Tenant Onboarding**
  - Automated tenant provisioning, subscription billing, and payment collection.
- [x] **6.3 Full White-Label Configuration**
  - Configurable logos, colors, typography, custom domains/subdomains, notification templates, and phased Chichewa localization (preserving required license notices).
- [x] **6.4 Backups, Monitoring & Incident Procedures**
  - Automated DB backups/recovery drills, centralized logging, error tracking, metrics, and incident runbooks.
- [x] **6.5 Security Assessment, SLAs & Enterprise Deployment**
  - Security audit, penetration/tenant-isolation verification, SLA definitions, and enterprise deployment/integration packages.

**Phase 6 Exit Criteria**: Customers can be onboarded, billed, white-labeled, supported, and safely operated at scale.
