 # Umunthuhub Foods

A modern multi-app food delivery platform **prototype** built as a pnpm monorepo.

This project includes polished frontend interfaces for customers and admins, a shared UI component library, and comprehensive TypeScript types. It is designed as a high-quality starting point / UI foundation for a multi-tenant food delivery platform.

> **Note**: This is a **prototype with mock data**. It is not a fully production-ready system. Vendor, Rider, and Corporate portals are planned but not yet built. There is no real backend, payments, or live order processing included.

---

## Architecture
umunthuhub-foods/
├── apps/
│ ├── admin/ # Admin portal
│ ├── customer/ # Customer web app
│ └── customer-mobile/ # Customer mobile app
│ └── rider-mobile/ # Rider mobile app
├── packages/
│ ├── ui/ # Shared React UI components
│ └── shared-types/ # Shared TypeScript types
└── package.json

Text

---

## Applications

### Customer App (`apps/customer`)
- Restaurant browsing & search
- Menu viewing & item customization
- Cart & checkout flow (mock)
- Order tracking UI
- Loyalty / rewards points
- 3D visualizations (Three.js)
- Responsive design + dark/light theme

### Admin Portal (`apps/admin`)
- Platform overview & analytics UI
- Tenant / organization management screens
- Staff management
- Billing & payouts UI (mock)
- Support ticket interface
- Store setup wizard UI

### Customer Mobile (`apps/customer-mobile`)
- Mobile-optimized customer experience
- Restaurant browsing, menu details, cart, checkout, order tracking, rewards

### Rider Mobile (`apps/rider-mobile`)
- Delivery offers, accept/decline flow, pickup and delivery status steps
- Pickup checklist and daily earnings summary
- Uses local demo data; no live dispatch or GPS backend is connected yet

### Vendor Mobile (`apps/vendor-mobile`)
- Kitchen queue with incoming, preparing, and ready order actions
- Pause/resume new order availability and toggle menu stock
- Uses local demo data; no live order or inventory sync is connected yet

### Planned (not yet built)
- Corporate ordering portal

---

## Tech Stack

- **Next.js 16** (App Router)
- **React 19**
- **TypeScript 5**
- **Tailwind CSS 4**
- **pnpm** workspaces
- Three.js, Recharts, canvas-confetti

---

## Getting Started

``` bash
# Install dependencies
pnpm install

# Run all apps
pnpm dev

# Run specific apps
pnpm dev:customer   # → http://localhost:3000
pnpm dev:admin      # → http://localhost:3001
pnpm dev:mobile
pnpm dev:rider      # Rider mobile app (Expo)
pnpm dev:vendor     # Vendor kitchen app (Expo)

What’s Included
Clean monorepo structure
Shared UI component library
Comprehensive TypeScript types for the platform
Multiple polished frontend applications
Modern design system
Mock data for demonstration
License & Pricing
This project is available under a Commercial License.

Asking price for full source code + commercial rights: $1,800 – $2,400 USD
(Negotiable depending on usage and support needs)

What’s included in the sale:

Full source code of both repositories
All apps and shared packages
Commercial rights to use, modify, and deploy
Basic handover support (optional)
For purchase or licensing inquiries:

Email: graysoncomrade7@gmail.com
Phone: +265 992 629 908 / +265 883 220 981
Live Demos
Customer App: [umunthuhub-foods-customer.vercel.app](https://umunthuhub-foods-customer.vercel.app/)
Admin Portal: [umunthuhub-foods-admin-r4sw.vercel.app](https://umunthuhub-foods-admin-r4sw.vercel.app/)
```
Status: Prototype / UI Foundation
Not production-ready — intended as a high-quality starting point for further development.
