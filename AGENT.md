# AGENT.md — Umunthuhub Foods Engineering & Agent Guide

This document defines the architecture, repository conventions, product principles, and **mandatory step-by-step development workflow** for AI agents and engineers working on **Umunthuhub Foods** (`umunthuhub-foods`).

It is derived from [Recommendations.md](./Recommendations.md) and the current monorepo state.

---

## 1. Current Repository State vs. Target Architecture

### What Exists Today
This repository is a **pnpm workspace monorepo** (`pnpm@10.33.2`) containing frontend prototypes and shared packages:

- `apps/customer` — Customer-facing Next.js (`16.3.1`) + React (`19.2.8`) + Tailwind CSS 4 + TypeScript 5 web app (port `3000`). Currently backed by client-side `apps/customer/db/indexedDB.ts` and React Context.
- `apps/admin` — Admin portal Next.js (`16.3.1`) + React (`19.2.8`) + Tailwind CSS 4 + TypeScript 5 web app (port `3001`), using `recharts` and `cloudinary`. Currently backed by client-side `apps/admin/db/indexedDB.ts` and React Context.
- `apps/customer-mobile` — Expo (`~57.0.24`) / React Native (`0.86.3`) / Expo Router (`~57.0.22`) / NativeWind / Zustand mobile app.
- `packages/ui` (`@umunthuhub/ui`) — Shared React UI component library.
- `packages/shared-types` (`@umunthuhub/shared-types`) — Shared TypeScript domain types across apps.

### What Is Proposed (Not Yet Built)
- **Backend API (`apps/api`)**: NestJS + PostgreSQL + Prisma + Redis/BullMQ + WebSockets + OpenAPI/Swagger.
- **FoodOps Copilot (AI Service Layer)**: Centralized server-side AI capabilities in NestJS.
- **Regional Payments, Rider Ops, POS/KDS, Inventory, Multi-branch, SaaS Billing**: Planned in phased order in [IMPLEMENTATION.md](./IMPLEMENTATION.md).

> **Accuracy Rule**: Never claim a backend, AI, payment, or messaging capability exists or is live until it is implemented, tested, and verified in this repository.

---

## 2. Core Product & Engineering Principles

1. **Multi-Tenant by Design (Strict Isolation)**
   - Every tenant-owned record, query, mutation, cache key, file path, and AI tool call must be scoped by tenant/organization/branch context.
   - Cross-tenant data exposure is a critical defect. Always write tenant-isolation tests for new backend endpoints and services.

2. **API-First & Single Source of Truth**
   - Business rules, pricing, tax calculations, permissions, and order state transitions live in backend services—never duplicated as authoritative logic in frontend clients.
   - Document public/internal APIs with OpenAPI/Swagger, use consistent validation and error shapes, and version public endpoints.

3. **Modular & White-Label Ready**
   - Capabilities should be modular so tenants can enable/subscribe to what they need.
   - Support configurable branding (logo, colors, typography, custom domains/subdomains), locale, currency, taxes, payment providers, and delivery zones.
   - Never strip required commercial ownership or license notices (see [LICENSE](./LICENSE)).

4. **One Mobile Framework**
   - `apps/customer-mobile` already uses **Expo / React Native**. Do not introduce a duplicate mobile framework (e.g., Flutter) without an explicit architectural decision.

5. **Backend-Only AI (`FoodOps Copilot`)**
   - Never call AI providers directly from untrusted frontend clients.
   - Route all AI calls through the NestJS AI Service Layer with:
     - Provider abstraction (avoid vendor lock-in).
     - Tenant-scoped retrieval and tool execution.
     - Structured output validation and prompt/model versioning.
     - Per-tenant usage metering, rate limits, and audit logs.
     - Human confirmation for consequential actions (orders, refunds, inventory, customer accounts, publishing content).
     - Strict grounding: never invent menu items, prices, stock status, ingredients, allergens, or nutritional claims.
     - Privacy: never send payment credentials, secrets, or unnecessary PII to AI providers.

6. **Malawi & Regional Market Readiness**
   - Default currency: **Malawi Kwacha (MWK)** with configurable multi-currency support.
   - Support cash-on-delivery and configurable delivery zones/fees; integrate Airtel Money, TNM Mpamba, bank/card, SMS, and WhatsApp Business only when implemented, tested, and provider-approved.
   - Design for low-bandwidth resilience and English + phased Chichewa localization.

7. **Auditability & Safe Financial/Risk Handling**
   - Log administrative, payment, refund, and AI-assisted actions.
   - Never present estimated/costing reports as audited accounting records.
   - Risk/abuse detection scores must prioritize human review with appeal and audit workflows—never auto-ban or auto-penalize customers solely from a model prediction.

---

## 3. Mandatory Development Workflow (One Feature at a Time)

Every task must follow this disciplined, incremental loop. **Do not batch multiple unrelated features together or skip verification.**

### Step-by-Step Execution Loop
1. **Select One Feature**: Pick the next single feature from [IMPLEMENTATION.md](./IMPLEMENTATION.md) (e.g., `1.3 Authentication and account lifecycle`).
2. **Inspect Before Editing**: Read the relevant files, `@umunthuhub/shared-types`, existing components/services, and tests so changes fit existing patterns.
3. **Implement Cleanly**:
   - Keep functions small, single-purpose, and well-typed.
   - Avoid duplicating logic across apps or modules; extract shared types to `@umunthuhub/shared-types` and shared web UI to `@umunthuhub/ui`.
   - Preserve unrelated comments and docstrings.
4. **Run Thorough Checks (Before Moving On)**:
   - **Type-check**: `pnpm type-check` (and app-level `tsc --noEmit` where applicable).
   - **Lint**: `pnpm lint` (and app/package-specific lint scripts, e.g., `pnpm --filter customer-mobile lint`).
   - **Tests**: Run unit, integration, and tenant-isolation tests for the feature.
   - **Build**: Verify affected apps/packages build cleanly (`pnpm build` or targeted filter build).
5. **Fix All Bugs & Lint Issues**:
   - Resolve every type error, lint error/warning, test failure, or runtime bug discovered during checks.
   - Re-run the checks after your final fix to confirm a clean pass.
6. **Gate Before Next Phase**:
   - Do **not** proceed to the next feature until the current feature's checks pass.
   - Do **not** proceed to the next phase until all features in the current phase are complete and the phase's **Exit Criteria** are verified.

---

## 4. Workspace Commands Reference

Run from the repository root unless noted:

| Command | Purpose |
| :--- | :--- |
| `pnpm install` | Install all workspace dependencies |
| `pnpm dev` | Run all apps in development mode |
| `pnpm dev:customer` | Run customer web app (`apps/customer`, port `3000`) |
| `pnpm dev:admin` | Run admin portal (`apps/admin`, port `3001`) |
| `pnpm dev:mobile` | Start Expo mobile app (`apps/customer-mobile`) |
| `pnpm build` | Build all apps |
| `pnpm build:customer` | Build `apps/customer` |
| `pnpm build:admin` | Build `apps/admin` |
| `pnpm lint` | Lint all apps under `apps/**` |
| `pnpm type-check` | Type-check all packages under `packages/**` |

When `apps/api` (NestJS) is added in Phase 1, add corresponding root scripts (`dev:api`, `build:api`, `test:api`, `lint:api`) and include them in the verification gate.

---

## 5. Quality & Security Checklist

Before marking any feature complete:
- [ ] Only one feature/slice was implemented in this step.
- [ ] Shared types updated in `packages/shared-types` if data contracts changed.
- [ ] Tenant isolation enforced and tested (no cross-tenant leakage).
- [ ] Input validation and consistent error handling applied.
- [ ] Audit log emitted for sensitive/admin/financial/AI actions.
- [ ] `pnpm type-check` passes.
- [ ] `pnpm lint` passes with zero errors.
- [ ] Relevant tests and builds pass after the final edit.

