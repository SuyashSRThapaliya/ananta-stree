#!/usr/bin/env bash
# Restore a backup made by backup.sh into the database and bucket named in the environment.
#   ./scripts/ops/restore.sh backups/20261127T000000Z
# WARNING: replaces the contents of the target database.
set -euo pipefail
DIR="${1:?Usage: restore.sh <backup-directory>}"
read -r -p "This will REPLACE the database at the configured DATABASE_URL. Type 'restore' to continue: " ok
[ "$ok" = "restore" ] || { echo "Cancelled."; exit 1; }
pg_restore --clean --if-exists --no-owner --no-acl --dbname "$DATABASE_URL" "$DIR/database.dump"
if [ "${STORAGE_DRIVER:-s3}" = "local" ]; then
  mkdir -p "${STORAGE_LOCAL_DIR:-.data/uploads}"; cp -r "$DIR/media/." "${STORAGE_LOCAL_DIR:-.data/uploads}/"
else
  aws s3 sync "$DIR/media" "s3://$S3_BUCKET" --endpoint-url "$S3_ENDPOINT" --only-show-errors
fi
echo "Restore complete. Run 'npm run db:migrate' if the backup is older than the code."
