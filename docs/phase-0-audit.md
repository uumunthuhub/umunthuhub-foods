# Phase 0.1 — Product & Codebase Audit

**Date**: November 2026  
**Scope**: Inventory of existing monorepo applications and shared packages prior to backend implementation.

---

## 1. Monorepo Inventory

| Workspace | Stack | Current Persistence / State | Status |
| :--- | :--- | :--- | :--- |
| `apps/customer` | Next.js `16.3.1`, React `19.2.8`, Tailwind CSS 4, TypeScript 5, `three` | Client-side `apps/customer/db/indexedDB.ts` + `AppContext.tsx` | Prototype UI |
| `apps/admin` | Next.js `16.3.1`, React `19.2.8`, Tailwind CSS 4, TypeScript 5, `recharts`, `cloudinary` | Client-side `apps/admin/db/indexedDB.ts` + `AppContext.tsx` | Multi-persona prototype UI |
| `apps/customer-mobile` | Expo `~57.0.24`, React Native `0.86.3`, Expo Router `~57.0.22`, NativeWind 4, Zustand | `src/mocks/data.ts` + `src/store/useAppStore.ts` | Prototype mobile app |
| `packages/ui` | React `19.2.8`, TypeScript 5 | Stateless UI primitives | Shared web UI kit (4 components) |
| `packages/shared-types` | TypeScript 5 | Domain type contracts | Shared across all apps |
| `apps/api` | *Not yet created* | — | Deferred until NestJS CLI install |

---

## 2. Screen & Component Inventory

### `apps/customer` (Port `3000`)

- **Layout**: `Header`, `Footer`, `TopSearchBar`, `CustomerSearchBar`
- **Customer Flows**: `CustomerHome`, `RestaurantMenu`, `ItemDetailModal`, `CartDrawer`, `CheckoutView`, `OrderTrackingView`, `OrdersView`, `AddressesView`, `RewardsView`, `SettingsView`, `CustomerSupport`, `AuthModal`, `ForgotPasswordModal`
- **Common**: `ProductCard`, `FoodScrollIndicator`

### `apps/admin` (Port `3001`)

Currently bundles four persona portals in a single Next.js app:

- **Platform Admin (`components/admin/*`)**: `AdminAuthView`, `AdminStoreSelectorView`, `AdminDashboard`, `TenantDirectory`, `CommissionPayouts`, `PlatformSettings`, `StaffManagement`, `TeamManagement`, `HelpDeskSupport`, `AdminProfile`, `InviteScreen`, `ForgotPassword`, plus modals (`AvatarUploadModal`, `NotificationPreferencesModal`, `PasswordChangeModal`, `SessionManagementModal`)
- **Vendor / Restaurant (`components/vendor/*`)**: `VendorDashboard`, `KitchenDisplaySystem`, `MenuManager`, `StoreSetupWizard`, `VendorOnboarding`, `VendorPromotions`
- **Rider (`components/rider/*`)**: `RiderDashboard`, `RiderTripExecution`, `RiderEarnings`
- **Corporate (`components/corporate/*`)**: `CorporatePortal`, `CorporateHome`, `CorporateMenu`, `CorporateOrders`, `CorporateStipends`
- **Server Route**: `apps/admin/app/api/upload/route.ts`

### `apps/customer-mobile` (Expo)

- **Routes (`src/app/*`)**: `_layout.tsx`, `index.tsx`, `restaurants.tsx`, `restaurant/[id].tsx`, `cart.tsx`, `orders.tsx`, `profile.tsx`
- **Auth Components (`src/components/auth/*`)**: `LoginScreen`, `RegisterScreen`, `ForgotPasswordScreen`
- **Shared/UI**: `VideoCarousel`, `Confetti`, `themed-text`, `themed-view`, `app-tabs`, `collapsible`

### `packages/ui` (`@umunthuhub/ui`)

- Exports: `ScrollableContainer`, `Modal`, `Badge`, `Button`

### `packages/shared-types` (`@umunthuhub/shared-types`)

- Defines: `Persona`, tab enums (`CustomerTab`, `VendorTab`, `RiderTab`, `AdminTab`, `CorporateTab`), `SetupStep`, `AdminOrganization`, `AdminUser`, `Tenant`, `MenuItem`, `MenuItemOption`, `CartItem`, `Order`, `OrderStatus`, `RiderJob`, `Promotion`, `SupportTicket`, `SupportChatMessage`, `TeamMember`, `LoyaltyReward`, `CorporatePackage`, `StaffStation`, `StaffShift`, `StaffMember`, `PlatformSettings`.

---

## 3. Gaps, Duplications & Demo-Only Functionality

1. **No Backend Persistence**: `apps/customer` and `apps/admin` each maintain separate `indexedDB.ts` databases (~42–44 KB each), and `apps/customer-mobile` uses `src/mocks/data.ts`. Data does not sync between customer, vendor, rider, and admin views.
2. **Duplicated Auth / Theme / Layout Primitives**: Auth modals/screens (`AuthModal`, `AdminAuthView`, `LoginScreen`, `RegisterScreen`, `ForgotPassword*`) and layout shells exist independently per app.
3. **Regional & Payment Gaps vs. `Recommendations.md`**:
   - `Order.paymentMethod` currently lists `'card' | 'apple_pay' | 'cash' | 'corporate_account'`—missing Malawi regional methods (`airtel_money`, `tnm_mpamba`, `bank_transfer`) and explicit payment-state fields.
   - `PlatformSettings` and `Tenant` lack explicit white-label branding fields (custom domain, subdomain, locale/Chichewa support, tax rules) and backend audit metadata.
4. **Package Verification**: `packages/shared-types` and `packages/ui` pass `tsc --noEmit` cleanly.
