# Phase 0.4 — Coding Standards, Verification Conventions & UI-Kit Readiness

**Date**: November 2026  
**References**: [AGENT.md](../AGENT.md), [IMPLEMENTATION.md](../IMPLEMENTATION.md), [packages/ui/README.md](../packages/ui/README.md)

---

## 1. Monorepo Coding Standards

1. **TypeScript Strictness**:
   - All shared domain contracts live in `packages/shared-types/src/index.ts`.
   - Avoid `any` in new modules; prefer explicit interfaces, discriminated unions, and `tsc --noEmit` verification.
2. **Component & Service Boundaries**:
   - Shared web UI primitives belong in `packages/ui` (`@umunthuhub/ui`).
   - Business rules, pricing, tax calculations, RBAC, and AI calls belong in `apps/api` (once scaffolded in Phase 1.1).
3. **Code Quality**:
   - Keep functions small and single-purpose with shallow nesting.
   - Extract shared helpers rather than duplicating logic across apps.
   - Preserve existing docstrings, comments, and commercial license notices.

---

## 2. Targeted Verification Commands

Run targeted checks for the packages/apps touched by a feature:

| Target | Type-Check Command | Lint / Build |
| :--- | :--- | :--- |
| `packages/shared-types` | `./node_modules/.bin/tsc -p packages/shared-types/tsconfig.json --noEmit` | `pnpm --filter @umunthuhub/shared-types build` |
| `packages/ui` | `./node_modules/.bin/tsc -p packages/ui/tsconfig.json --noEmit` | `pnpm --filter @umunthuhub/ui build` |
| `apps/customer` | `./node_modules/.bin/tsc -p apps/customer/tsconfig.json --noEmit` | `pnpm --filter customer-app lint` / `build:customer` |
| `apps/admin` | `./node_modules/.bin/tsc -p apps/admin/tsconfig.json --noEmit` | `pnpm --filter admin-portal lint` / `build:admin` |
| `apps/customer-mobile` | `pnpm --filter customer-mobile exec tsc --noEmit` | `pnpm --filter customer-mobile lint` |

---

## 3. UI-Kit Release Readiness (`@umunthuhub/ui` & `@umunthuhub/shared-types`)

- Documented `@umunthuhub/ui` components and props in [packages/ui/README.md](../packages/ui/README.md).
- Both `@umunthuhub/ui` and `@umunthuhub/shared-types` compile cleanly with `tsc --noEmit` and are decoupled from backend dependencies, ready for independent UI-kit distribution.

