#!/bin/sh
set -eu

BACKUP_DIR=/backups
INTERVAL_SECONDS=86400
RETENTION_DAYS=14

while true; do
  file="$BACKUP_DIR/portfolio-$(date -u +%Y%m%dT%H%M%SZ).dump"
  if pg_dump -Fc -f "$file.partial"; then
    mv "$file.partial" "$file"
    echo "Backup written: $file"
  else
    rm -f "$file.partial"
    echo "Backup failed" >&2
  fi
  find "$BACKUP_DIR" -name 'portfolio-*.dump' -mtime +"$RETENTION_DAYS" -delete
  sleep "$INTERVAL_SECONDS"
done
