#!/usr/bin/env bash
set -euo pipefail

# Database recovery drill script: verifies backup checksum, restores into a scratch database,
# validates core tables, and cleans up the scratch database.
# Usage: BACKUP_FILE=./backups/umunthuhub-....sql.gz ADMIN_DATABASE_URL=postgres://postgres:...@host:5432/postgres ./scripts/db-restore-drill.sh

: "${BACKUP_FILE:?BACKUP_FILE must be set}"
: "${ADMIN_DATABASE_URL:?ADMIN_DATABASE_URL must be set}"
DRILL_DB="umunthuhub_drill_$(date -u +%Y%m%d%H%M%S)"

if [[ -f "${BACKUP_FILE}.sha256" ]]; then
  echo "[drill] Verifying SHA-256 checksum..."
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

echo "[drill] Creating scratch database ${DRILL_DB}..."
psql "${ADMIN_DATABASE_URL}" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${DRILL_DB}\";"

cleanup() {
  echo "[drill] Dropping scratch database ${DRILL_DB}..."
  psql "${ADMIN_DATABASE_URL}" -c "DROP DATABASE IF EXISTS \"${DRILL_DB}\";" >/dev/null 2>&1 || true
}
trap cleanup EXIT

DRILL_URL="${ADMIN_DATABASE_URL%/*}/${DRILL_DB}"

echo "[drill] Restoring ${BACKUP_FILE} into ${DRILL_DB}..."
gunzip -c "${BACKUP_FILE}" | psql "${DRILL_URL}" -v ON_ERROR_STOP=1 >/dev/null

echo "[drill] Verifying core tables..."
psql "${DRILL_URL}" -v ON_ERROR_STOP=1 -c 'SELECT COUNT(*) AS tenant_count FROM "Tenant"; SELECT COUNT(*) AS order_count FROM "Order";'

echo "[drill] Recovery drill PASSED."
