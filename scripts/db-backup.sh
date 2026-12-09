#!/usr/bin/env bash
set -euo pipefail

# Automated PostgreSQL backup script with retention pruning and SHA-256 verification.
# Usage: DATABASE_URL=postgres://... BACKUP_DIR=/var/backups/umunthuhub RETENTION_DAYS=14 ./scripts/db-backup.sh

: "${DATABASE_URL:?DATABASE_URL must be set}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/umunthuhub-${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "[backup] Starting pg_dump -> ${OUT_FILE}"
pg_dump "${DATABASE_URL}" --no-owner --no-acl | gzip -9 > "${OUT_FILE}"
sha256sum "${OUT_FILE}" > "${OUT_FILE}.sha256"

echo "[backup] Verifying gzip integrity..."
gzip -t "${OUT_FILE}"

echo "[backup] Pruning backups older than ${RETENTION_DAYS} days in ${BACKUP_DIR}"
find "${BACKUP_DIR}" -name "umunthuhub-*.sql.gz*" -mtime "+${RETENTION_DAYS}" -delete

echo "[backup] Completed: ${OUT_FILE}"
