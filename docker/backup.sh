#!/bin/sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"
RETRY_SECONDS="${BACKUP_RETRY_SECONDS:-300}"
MAX_ATTEMPTS="${BACKUP_MAX_ATTEMPTS:-3}"
RETENTION_DAYS=14

dump() {
  file="$BACKUP_DIR/portfolio-$(date -u +%Y%m%dT%H%M%SZ).dump"
  if pg_dump -Fc -f "$file.partial"; then
    mv "$file.partial" "$file"
    echo "Backup written: $file"
    return 0
  fi
  rm -f "$file.partial"
  return 1
}

dump_with_retries() {
  attempt=1
  while ! dump; do
    echo "Backup attempt $attempt of $MAX_ATTEMPTS failed" >&2
    if [ "$attempt" -ge "$MAX_ATTEMPTS" ]; then
      return 1
    fi
    attempt=$((attempt + 1))
    sleep "$RETRY_SECONDS"
  done
}

while true; do
  # Prune only after a fresh dump exists, so an outage never ages out the last good backups.
  if dump_with_retries; then
    find "$BACKUP_DIR" -name 'portfolio-*.dump' -mtime +"$RETENTION_DAYS" -delete
  fi
  sleep "$INTERVAL_SECONDS"
done
