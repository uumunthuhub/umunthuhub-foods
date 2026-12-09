# Phase 0.2 — User Roles, Permissions & End-to-End Workflows

**Date**: November 2026  
**Sources**: [Recommendations.md](../Recommendations.md), [packages/shared-types/src/index.ts](../packages/shared-types/src/index.ts)

---

## 1. User Roles & Tenancy Boundaries

| Role | Persona Key | Scope | Primary Applications |
| :--- | :--- | :--- | :--- |
| **Customer** | `customer` | Self-owned profile/orders; reads public/serviceable tenant menus | `apps/customer`, `apps/customer-mobile` |
| **Restaurant Owner** | `vendor` / `admin` (`Owner`) | Full organization + all owned tenant branches | `apps/admin` (Vendor/Admin views) |
| **Restaurant Manager** | `vendor` (`General Manager` / `Manager`) | Assigned tenant/branch(es) | `apps/admin` (Vendor views) |
| **Kitchen Staff** | `vendor` (`Head Chef`, `Line Cook`, `Expo QC`, etc.) | Assigned branch KDS & order prep stations | `apps/admin` (`KitchenDisplaySystem`) |
| **Rider** | `rider` | Self-owned shift/earnings + assigned `RiderJob` deliveries | `apps/admin` (Rider views; dedicated app later) |
| **Platform Administrator** | `admin` | Platform-wide governance, tenant approvals, commissions, disputes | `apps/admin` (Admin views) |
| **Corporate Manager** | `corporate` | Corporate client organization, team stipends, bulk/team orders | `apps/admin` (Corporate views) |

---

## 2. Role-Based Access Control (RBAC) Matrix

| Capability | Customer | Kitchen Staff | Restaurant Manager | Restaurant Owner | Rider | Corporate Manager | Platform Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Browse serviceable menus | Read | — | Read | Read | — | Read (Corporate) | Read |
| Place & cancel own order (pre-prep) | Create / Cancel* | — | — | — | — | Create (Team) | — |
| Accept / reject incoming orders | — | Read | Read / Write | Read / Write | — | — | Override* |
| Update KDS prep status (`cooking`, `ready`) | — | Write | Write | Write | — | — | — |
| Manage menu, pricing, modifiers | — | — | Write* | Write | — | — | Read / Suspend |
| Manage staff roster & shifts | — | — | Write (Branch) | Write (Org) | — | — | Read |
| Accept & execute delivery jobs | — | — | — | — | Write (Assigned) | — | Reassign* |
| Approve refunds / payment adjustments | Request | — | Write* (if permitted) | Write* | — | — | Write* |
| View financial & settlement reports | Own receipts | — | Branch* | Org | Own earnings | Own invoices | Platform-wide* |
| Approve / suspend tenants & commissions | — | — | — | — | — | — | Write* |
| View immutable audit logs | — | — | Branch | Org | — | — | Platform-wide* |
| **FoodOps Copilot** (Backend AI) | Support & discovery | Order/prep clarity | Daily ops & reports | Sales, stock & trends | Route & delivery info | Team order insights | Platform BI* |

*\*Requires business-rule validation, explicit permission flag (e.g., `canApproveRefunds`), human confirmation for consequential actions, and/or immutable audit logging.*

---

## 3. Core End-to-End Workflows

### 3.1 Order-to-Delivery Lifecycle

1. **Discovery & Cart**: Customer browses serviceable restaurants (`apps/customer` or `apps/customer-mobile`) and adds `MenuItem` + `MenuItemOption` selections to cart.
2. **Checkout & Validation (Backend Authoritative)**:
   - API validates item availability, option selections, delivery zone serviceability, delivery fee, tax, promo code, and calculates authoritative totals.
   - Payment is initiated (`cash` / COD, `airtel_money`, `tnm_mpamba`, `card`, or `corporate_account` once integrated).
3. **Order Acceptance & KDS**:
   - Order enters `incoming` state; restaurant receives real-time notification.
   - Manager/kitchen accepts order -> transitions to `cooking` (`cookingStartedAt`), routed to KDS stations.
   - Kitchen marks `ready` (`readyAt`).
4. **Rider Dispatch & Fulfilment**:
   - Eligible online riders receive a time-bounded `RiderJob` offer (`offered`).
   - Rider accepts (`accepted`), arrives at pickup (`at_pickup`), confirms pickup (`picked_up`, order -> `picked_up`), and delivers (`at_dropoff` -> `completed`, order -> `delivered` with optional `dropoffPhoto` / `deliveryNotes`).
5. **Settlement & Rating**:
   - Ledger records order revenue, platform commission, rider payout, and restaurant net settlement.
   - Customer can rate/review or open a `SupportTicket`.

### 3.2 Restaurant Onboarding & Approval

1. **Application**: Owner submits organization + store details (`StoreSetupWizard` / `VendorOnboarding`: `org_creation` -> `store_details` -> `operations` -> `products_staff`).
2. **Review**: Platform Admin reviews compliance, delivery zone, and payout details, then approves or requests changes (logged as an audit event).
3. **Go-Live**: Tenant is marked active (`completed`), menus published, and branch operating hours enforced.

### 3.3 Refund, Cancellation & Support Dispute Workflow

1. **Trigger**: Customer requests cancellation/refund or opens a `SupportTicket` (directly or via FoodOps Copilot Customer Support).
2. **Rule Check**: Backend checks order state (`incoming` vs. already `cooking`/`picked_up`) and tenant cancellation policy.
3. **Human Confirmation & Approval**: Consequential refunds/adjustments require explicit customer confirmation and authorized staff/admin approval (`canApproveRefunds` or Platform Admin).
4. **Execution & Audit**: Payment provider refund or ledger credit is recorded with an immutable audit event.

### 3.4 FoodOps Copilot (Role-Aware Backend AI)

1. **Authenticated Request**: Client sends prompt to NestJS AI endpoint (never directly to an AI provider).
2. **Context & Tool Scoping**: Backend resolves user role + `tenantId`/`branchId` and exposes only authorized, tenant-scoped read tools.
3. **Validation & Grounding**: Structured output validated against schema; menu/price/stock responses must come from live DB records (no invented items, prices, or allergens).
4. **Consequential Action Gate**: Any action affecting money, orders, inventory, customer accounts, or published menu content returns a proposed action requiring explicit human confirmation.
5. **Metering & Audit**: Token usage, cost, latency, and action outcomes are logged per tenant.
