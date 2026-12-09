# Umunthuhub Foods — Incident Response & Operations Runbook

## 1. Severity Levels
- **SEV-1 (Critical)**: Total platform outage, database unavailable, or payment processing completely down across all tenants. Target acknowledgement: **5 min**.
- **SEV-2 (High)**: Major feature degraded (e.g., Paychangu webhook delays, mobile money timeouts, single-region delivery zone failure). Target acknowledgement: **15 min**.
- **SEV-3 (Medium)**: Non-blocking bug, single-tenant configuration error, or elevated 4xx rate. Target acknowledgement: **2 hours**.
- **SEV-4 (Low)**: Cosmetic issue or minor warning.

## 2. First-5-Minutes Triage Checklist
1. **Check API Readiness**:
   ```bash
   curl -fsS https://api.umunthuhub.com/api/v1/ops/readiness
   ```
   Expected: `{"status":"ready","database":"ok",...}`.
2. **Inspect Runtime Metrics & Recent Tracked Errors** (Platform Admin JWT required):
   - JSON snapshot: `GET /api/v1/ops/metrics`
   - Prometheus scrape: `GET /api/v1/ops/metrics/prometheus`
3. **Correlate Logs by `x-request-id`**:
   - Every HTTP response includes `x-request-id`. Filter centralized JSON logs by `requestId` or `tenantId` to trace failing requests.

## 3. Common Incident Procedures

### A. Database Connectivity / High Latency
1. Verify `ops/readiness` returns `"database": "error"`.
2. Check PostgreSQL connection pool saturation (`DATABASE_URL` / Supabase pooler) and active locks.
3. If data corruption or accidental deletion occurred, execute the restore procedure using `scripts/db-backup.sh` archives and verify with `scripts/db-restore-drill.sh` before promoting.

### B. Paychangu / Mobile Money (Airtel Money & TNM Mpamba) Outage
1. Check `PAYCHANGU_SECRET_KEY` and webhook signature errors in `ops/metrics` (`recentErrors`).
2. Pending orders can fall back to **Cash On Delivery (COD)** while payment gateway recovers.
3. Once Paychangu recovers, reconcile stuck `pending` transactions via `GET /api/v1/payments/:transactionId/verify`.

### C. Periodic Backup & Recovery Drill
- Automated nightly backup: `scripts/db-backup.sh` (14-day retention + SHA-256 checksum).
- Monthly recovery drill: run `scripts/db-restore-drill.sh` and record verification via `POST /api/v1/ops/backup-drill`.
