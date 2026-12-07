#!/bin/sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"
RETRY_SECONDS="${BACKUP_RETRY_SECONDS:-300}"
MAX_ATTEMPTS="${BACKUP_MAX_ATTEMPTS:-3}"
RETENTION_COUNT=10
STALE_PARTIAL_MINUTES=1440

require_positive_integer() {
  case "$2" in
    '' | *[!0-9]*)
      echo "$1 must be a positive integer, got '$2'" >&2
      exit 1
      ;;
  esac
  if [ "$2" -lt 1 ]; then
    echo "$1 must be a positive integer, got '$2'" >&2
    exit 1
  fi
}

require_positive_integer BACKUP_INTERVAL_SECONDS "$INTERVAL_SECONDS"
require_positive_integer BACKUP_RETRY_SECONDS "$RETRY_SECONDS"
require_positive_integer BACKUP_MAX_ATTEMPTS "$MAX_ATTEMPTS"

# A shell only runs a trap between foreground commands, so sleeping in the background keeps `docker stop` immediate.
trap 'exit 0' TERM INT

nap() {
  sleep "$1" &
  wait $!
}

dump() {
  file="$BACKUP_DIR/portfolio-$(date -u +%Y%m%dT%H%M%SZ).dump"
  if pg_dump -Fc -f "$file.partial"; then
    mv "$file.partial" "$file" || {
      rm -f "$file.partial"
      return 1
    }
    echo "Backup written: $file"
    return 0
  fi
  rm -f "$file.partial"
  return 1
}

# Only timestamped (automatic) dumps count, so a hand-made one is never removed. Their names sort by date.
prune() {
  find "$BACKUP_DIR" -name 'portfolio-[0-9]*.dump' | sort -r | tail -n +"$((RETENTION_COUNT + 1))" |
    while IFS= read -r old; do
      rm -f "$old"
    done
}

dump_with_retries() {
  attempt=1
  while ! dump; do
    echo "Backup attempt $attempt of $MAX_ATTEMPTS failed" >&2
    if [ "$attempt" -ge "$MAX_ATTEMPTS" ]; then
      return 1
    fi
    attempt=$((attempt + 1))
    nap "$RETRY_SECONDS"
  done
}

while true; do
  # A killed container can leave a .partial behind, which nothing else would ever remove.
  find "$BACKUP_DIR" -name 'portfolio-*.dump.partial' -mmin +"$STALE_PARTIAL_MINUTES" -delete
  # Prune only after a fresh dump exists, so an outage never ages out the last good backups.
  if dump_with_retries; then
    prune
  fi
  nap "$INTERVAL_SECONDS"
done
