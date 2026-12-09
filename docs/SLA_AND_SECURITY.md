# Umunthuhub Foods — Security Assessment, SLAs & Enterprise Deployment

## 1. Service Level Agreement (SLA) Definitions
| Tier | Monthly Uptime | RPO | RTO | SEV-1 Ack | SEV-2 Ack |
| --- | --- | --- | --- | --- | --- |
| Starter / Growth | 99.5% | 60 min | 120 min | 30 min | 2 hours |
| Enterprise White-Label | 99.9% | 15 min | 30 min | 5 min | 15 min |

- Live SLA & uptime status endpoint: `GET /api/v1/ops/sla`
- Readiness probe: `GET /api/v1/ops/readiness`

## 2. Security & Tenant-Isolation Controls
- **Authentication**: Supabase JWT verification (`JwtAuthGuard` globally registered; opt-in `@Public()` routes only).
- **Multi-Tenant Isolation**:
  - `TenantContextService` resolves `x-tenant-id` / authenticated membership context.
  - All tenant-owned queries (`orders`, `payments`, `subscriptions`, `invoices`, `whitelabel`, `inventory`, `audit`) filter explicitly by `tenantId` and return `404`/`403` on cross-tenant access.
  - `EntitlementGuard` fails closed (`403 Forbidden`) when tenant context or active plan entitlement is missing.
- **Payment Security**:
  - Paychangu webhooks verify `x-paychangu-signature` using HMAC-SHA256 with timing-safe comparison (`crypto.timingSafeEqual`) and re-verify transactions against Paychangu's API before marking orders `paid`.
- **Transport & HTTP Hardening**:
  - `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` strips and rejects unexpected payload fields.
  - `securityHeadersMiddleware` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` (production).

## 3. Enterprise Deployment & Integration Package
- Container orchestration template: `docker-compose.enterprise.yml`
- Required environment variables: see `apps/api/.env.example` (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `PAYCHANGU_SECRET_KEY`, `CORS_ORIGINS`).
- Automated backups & recovery drills: `scripts/db-backup.sh` and `scripts/db-restore-drill.sh`.
- Webhook integrations: tenant-scoped `WebhookSubscription` endpoints with signed delivery logs.
