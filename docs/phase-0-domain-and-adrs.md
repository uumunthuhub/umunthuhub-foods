# Phase 0.3 — Domain Model, Tenant Boundaries & ADRs

**Date**: November 2026  
**Sources**: [Recommendations.md](../Recommendations.md), [packages/shared-types/src/index.ts](../packages/shared-types/src/index.ts)

---

## 1. Multi-Tenant Hierarchy & Isolation Boundaries

```text
Platform (Umunthuhub Foods)
 ├── PlatformSettings & Platform Admin Governance
 ├── Organization (Restaurant Group or Corporate Client)
 │    ├── Tenant (Restaurant Brand / Store)
 │    │    ├── TenantSettings (MWK/Currency, Locale, Tax, White-Label Branding)
 │    │    ├── Branch (Physical Outlet / Kitchen, Operating Hours, DeliveryZone)
 │    │    ├── Menu Catalog (Category -> MenuItem -> MenuItemOption -> Choice)
 │    │    ├── StaffMember & StaffShift (Branch/Tenant scoped)
 │    │    ├── Orders & PaymentTransactions (Tenant + Branch scoped)
 │    │    ├── Promotions, Inventory & Settlements (Tenant/Branch scoped)
 │    │    └── AiUsageLog & AuditEvents (Tenant scoped)
 └── Global Entities (Cross-Tenant by Controlled Association)
      ├── User (Customer, Staff, Rider, Admin identities)
      ├── CustomerProfile & Addresses (Owned by User; Orders scoped to Tenant)
      └── RiderProfile & RiderJob (Assigned per Order; Rider sees only active/own jobs)
```

### Tenant Isolation Rules
1. **Mandatory Scoping**: Every tenant-owned record carries `tenantId` (and `branchId` / `organizationId` where applicable). All queries, updates, deletes, cache keys, and file uploads must filter by the authenticated tenant context.
2. **No Client-Trusted Tenant IDs**: Tenant context is derived from authenticated membership/claims or explicit public store slug—never blindly trusted from unvalidated request bodies.
3. **Platform Admin Access**: Cross-tenant administrative reads/writes require `Platform Administrator` authorization and emit an immutable `AuditEvent`.
4. **AI Tool Scoping**: `FoodOps Copilot` tools execute strictly within the caller's `tenantId` and role permissions.

---

## 2. Core Domain Model (Phase 1–4 Target)

| Domain Area | Core Entities | Key Notes |
| :--- | :--- | :--- |
| **Identity & Audit** | `User`, `Session`, `RoleAssignment`, `AuditEvent` | RBAC per tenant/organization; immutable audit trail for admin/payment/AI actions |
| **Tenancy & White-Label** | `Organization`, `Tenant`, `Branch`, `TenantSettings` | Supports multi-branch orgs, custom domains, branding, currency (`MWK` default), tax rules |
| **Catalog** | `Category`, `MenuItem`, `MenuItemOption`, `MenuItemOptionChoice` | Tenant/branch availability, prep time, dietary flags (`isVeg`, `isSpicy`, `isGlutenFree`) |
| **Commerce & Orders** | `CustomerProfile`, `Address`, `Order`, `OrderItem` | Authoritative backend pricing (`subtotal`, `deliveryFee`, `serviceFee`, `discount`, `tip`, `total`) |
| **Payments** | `PaymentTransaction`, `Refund`, `Settlement` | Provider-agnostic ledger; COD baseline + verified webhook callbacks for digital providers |
| **Delivery & Riders** | `DeliveryZone`, `RiderProfile`, `RiderJob` | Serviceability rules, time-bounded job offers, status lifecycle, proof of delivery |
| **Operations & Loyalty** | `StaffMember`, `StaffShift`, `Promotion`, `LoyaltyAccount`, `SupportTicket` | KDS/POS operations, promos, loyalty points, support threads |
| **FoodOps Copilot** | `AiUsageLog`, `AiPromptVersion`, `AiToolAuditEvent` | Per-tenant token/cost metering, prompt versioning, structured output validation |

---

## 3. Architecture Decision Records (ADRs)

### ADR-001: Single Mobile Framework (Expo / React Native)
- **Decision**: Standardize mobile development on the existing `apps/customer-mobile` (Expo + React Native + Expo Router + NativeWind + Zustand).
- **Rationale**: Avoids maintaining duplicate mobile codebases (e.g., Flutter alongside React Native) and shares TypeScript contracts directly with `@umunthuhub/shared-types`.

### ADR-002: Shared Database Multi-Tenancy with Enforced Tenant Context
- **Decision**: Use a single PostgreSQL database (via Prisma) with mandatory `tenantId` columns on all tenant-owned tables, enforced by request-scoped NestJS context/guards and verified by automated cross-tenant isolation tests.
- **Rationale**: Balances operational simplicity and cost-efficiency for SaaS/SME restaurants while maintaining strict programmatic isolation.

### ADR-003: API-First NestJS Backend (`apps/api`)
- **Decision**: Build `apps/api` with NestJS (scaffolded via official NestJS CLI), OpenAPI/Swagger, PostgreSQL/Prisma, and Redis/BullMQ. Migrate `apps/customer`, `apps/admin`, and `apps/customer-mobile` off `indexedDB.ts` and mock data incrementally.
- **Rationale**: Centralizes business rules, pricing, permissions, and order state transitions in one auditable backend consumed by web, mobile, POS, and third-party integrations.

### ADR-004: Backend-Only AI Service Layer (`FoodOps Copilot`)
- **Decision**: Route all AI interactions through a centralized NestJS AI module with provider abstraction, tenant-scoped tools, structured output validation, usage metering, and human confirmation for consequential actions.
- **Rationale**: Prevents API key exposure, enforces tenant boundaries, eliminates hallucinated prices/products, and keeps AI costs measurable.

### ADR-005: Malawi & Regional Market Readiness
- **Decision**: Default currency to Malawi Kwacha (`MWK`) with configurable currency/tax/locale settings (`en` + phased Chichewa `ny`), cash-on-delivery as baseline, and feature-flagged/provider-gated Airtel Money, TNM Mpamba, SMS, and WhatsApp Business adapters.
- **Rationale**: Ensures immediate usability in Malawi while supporting multi-region SaaS expansion without advertising unverified integrations.

