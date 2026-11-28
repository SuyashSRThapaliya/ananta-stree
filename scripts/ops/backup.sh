#!/usr/bin/env bash
# Back up the database and every image.
#   DATABASE_URL=... S3_BUCKET=... S3_ENDPOINT=... AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... ./scripts/ops/backup.sh
# Requires: pg_dump (PostgreSQL 16 client) and the AWS CLI (works with R2).
set -euo pipefail
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT="backups/$STAMP"
mkdir -p "$OUT"
echo "Dumping database…"
pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > "$OUT/database.dump"
if [ "${STORAGE_DRIVER:-s3}" = "local" ]; then
  echo "Copying local images…"; cp -r "${STORAGE_LOCAL_DIR:-.data/uploads}" "$OUT/media"
else
  echo "Copying images from the bucket…"
  aws s3 sync "s3://$S3_BUCKET" "$OUT/media" --endpoint-url "$S3_ENDPOINT" --only-show-errors
fi
echo "Backup written to $OUT"
