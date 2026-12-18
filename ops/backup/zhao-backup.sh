#!/usr/bin/env bash
set -Eeuo pipefail

umask 077

ENV_FILE="${ZHAO_BACKUP_ENV_FILE:-/etc/zhao-family/backup.env}"
if [[ -f "$ENV_FILE" ]]; then
  # shellcheck disable=SC1090
  source "$ENV_FILE"
fi

# --- Notifications -----------------------------------------------------------
# Email goes through the Brevo transactional API (same account the backend
# uses). Set BACKUP_ALERT_EMAIL to enable. The API key is read from
# BREVO_API_KEY, or else from the backend's .env, so it is not duplicated.
BACKEND_ENV_FILE="${BACKEND_ENV_FILE:-/opt/zhao-family/apps/backend/.env}"

read_backend_env() {
  [[ -r "$BACKEND_ENV_FILE" ]] || return 0
  grep -E "^$1=" "$BACKEND_ENV_FILE" | head -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'
}

# send_email <subject> <body>. Never fails the backup: notification problems
# are reported on stderr only. Subject/body must not contain double quotes or
# backslashes (they are built from fixed text, numbers and paths only).
send_email() {
  local subject="$1" body="$2"
  [[ -n "${BACKUP_ALERT_EMAIL:-}" ]] || return 0

  local api_key="${BREVO_API_KEY:-$(read_backend_env BREVO_API_KEY)}"
  local sender="${BACKUP_MAIL_FROM:-$(read_backend_env MAIL_FROM_EMAIL)}"
  if [[ -z "$api_key" || -z "$sender" ]]; then
    echo "send_email: BREVO_API_KEY or sender address missing, skipping" >&2
    return 0
  fi

  body="${body//$'\n'/\\n}"
  # The API key goes through a curl config on stdin so it never shows in `ps`.
  printf 'header = "api-key: %s"\n' "$api_key" |
    curl -fsS --max-time 30 -K - \
      -X POST https://api.brevo.com/v3/smtp/email \
      -H 'Content-Type: application/json' \
      --data "{\"sender\":{\"email\":\"$sender\",\"name\":\"ZHAO Backup\"},\"to\":[{\"email\":\"$BACKUP_ALERT_EMAIL\"}],\"subject\":\"$subject\",\"textContent\":\"$body\"}" \
      >/dev/null || echo "send_email: Brevo request failed" >&2
}

notify_failure() {
  local exit_code="$1" host_name
  host_name="$(hostname)"

  send_email "[ZHAO] BACKUP FAILED on $host_name" \
    "The nightly backup failed (exit code $exit_code, line ${failed_line:-?}).\nHost: $host_name\nTime: $(date -u +%FT%TZ)\nn8n: ${n8n_status:-not reached}\nSecrets bundle: ${secrets_status:-not reached}\nOffsite copy: ${offsite_status:-not reached}\nSee /home/ubuntu/zhao-backups/backup.log on the server."

  if [[ -n "${BACKUP_FAILURE_WEBHOOK_URL:-}" ]]; then
    curl -fsS \
      -X POST \
      -H 'Content-Type: application/json' \
      --data "{\"text\":\"Zhao backup failed on $host_name with exit code $exit_code\"}" \
      "$BACKUP_FAILURE_WEBHOOK_URL" >/dev/null || true
  fi
}

# Daily "all good" mail. If it stops arriving, the cron itself is not running,
# which a failure-only alert could never tell you.
notify_success() {
  local host_name disk_free
  host_name="$(hostname)"
  disk_free="$(df -h --output=avail "$BACKUP_ROOT" | tail -n1 | tr -d ' ')"

  send_email "[ZHAO] backup OK $(date -u +%F)" \
    "Backup completed.\nHost: $host_name\nFolder: $(basename "${backup_dir:-?}")\nDatabase dump: $(du -h "${db_file:-/dev/null}" 2>/dev/null | cut -f1)\nUploads archive: $(du -h "${uploads_file:-/dev/null}" 2>/dev/null | cut -f1)\nn8n: ${n8n_status:-n/a}\nSecrets bundle: ${secrets_status:-n/a}\nOffsite copy: ${offsite_status:-not configured}\nOffsite prune: ${prune_status:-off}\nFree disk space: $disk_free"
}

# EXIT (not ERR) so that the explicit `exit 2/3/4` paths below notify as well.
backup_ok=0
failed_line=""
trap 'failed_line=$LINENO' ERR
trap 'exit_code=$?; if declare -F cleanup_secret_stage >/dev/null; then cleanup_secret_stage; fi; if [[ $exit_code -ne 0 ]]; then notify_failure "$exit_code"; elif [[ $backup_ok -eq 1 ]]; then notify_success; fi' EXIT

: "${DB_HOST:=127.0.0.1}"
: "${DB_PORT:=3310}"
: "${DB_NAME:=zhao_family}"
: "${DB_USER:=zhao_app}"
: "${BACKUP_ROOT:=/home/ubuntu/zhao-backups}"
: "${UPLOADS_DIR:=/opt/zhao-family/apps/backend/uploads}"
: "${LOCAL_RETENTION_DAYS:=7}"
: "${RCLONE_BIN:=rclone}"
# Remote retention: keep every backup from the last N days plus the first one
# of each month. Defaults to dry-run (log what would go); set
# REMOTE_PRUNE_MODE=apply to really delete.
: "${REMOTE_RETENTION_DAYS:=30}"
: "${REMOTE_PRUNE_MODE:=dry-run}"
: "${REMOTE_MIN_KEEP:=14}"

# n8n runs next to the backend. Set N8N_POSTGRES_CONTAINER to an empty string to
# skip n8n entirely. The secrets bundle (n8n encryption key, n8n and backend
# .env) is only made when BACKUP_AGE_RECIPIENT, an age *public* key, is set:
# secrets are never written to the backup or R2 unencrypted.
: "${N8N_POSTGRES_CONTAINER=n8n-postgres}"
: "${N8N_CONTAINER:=n8n}"
: "${N8N_DIR:=/home/ubuntu/n8n}"
: "${N8N_CONFIG_PATH:=/home/node/.n8n/config}"
: "${BACKEND_ENV_FILE:=/opt/zhao-family/apps/backend/.env}"
: "${BACKUP_AGE_RECIPIENT:=}"

# shellcheck source=retention.sh
source "$(dirname "${BASH_SOURCE[0]}")/retention.sh"
# shellcheck source=extras.sh
source "$(dirname "${BASH_SOURCE[0]}")/extras.sh"

if [[ -z "${DB_PASSWORD:-}" ]]; then
  echo "DB_PASSWORD is required. Set it in $ENV_FILE or the environment." >&2
  exit 2
fi

# prune_remote: apply the retention policy to $RCLONE_DEST. Safety rails: only
# directories named scheduled-YYYYMMDD_HHMMSS are touched, at least
# REMOTE_MIN_KEEP backups must remain, and the newest backup is never removed.
prune_remote() {
  local cutoff listing victims total victim_count
  cutoff="$(date -u -d "-${REMOTE_RETENTION_DAYS} days" +%Y%m%d)"
  listing="$("$RCLONE_BIN" lsf "$RCLONE_DEST" --dirs-only | sort)"
  total="$(grep -c . <<<"$listing" || true)"
  victims="$(select_prunable "$cutoff" <<<"$listing")"
  victim_count="$(grep -c . <<<"$victims" || true)"

  if (( total - victim_count < REMOTE_MIN_KEEP )); then
    echo "prune: refusing, only $((total - victim_count)) of $total backups would remain (min $REMOTE_MIN_KEEP)" >&2
    prune_status="refused (would leave fewer than $REMOTE_MIN_KEEP backups)"
    return 1
  fi

  if [[ "$REMOTE_PRUNE_MODE" != "apply" ]]; then
    echo "prune (dry-run): would delete $victim_count of $total remote backups (kept: newer than $cutoff, first of each month, newest)"
    [[ "$victim_count" -eq 0 ]] || echo "prune (dry-run): oldest $(head -n1 <<<"$victims"), newest $(tail -n1 <<<"$victims")"
    prune_status="dry-run: would delete $victim_count of $total backups"
    return 0
  fi

  local victim
  while IFS= read -r victim; do
    [[ -n "$victim" ]] || continue
    "$RCLONE_BIN" purge "$RCLONE_DEST/${victim%/}"
  done <<<"$victims"
  echo "prune: deleted $victim_count of $total remote backups"
  prune_status="deleted $victim_count of $total old backups"
}

timestamp="$(date -u +%Y%m%d_%H%M%S)"
backup_dir="$BACKUP_ROOT/scheduled-$timestamp"
db_dir="$backup_dir/db"
uploads_dir="$backup_dir/uploads"
manifest_dir="$backup_dir/manifests"

n8n_dir="$backup_dir/n8n"
secrets_dir="$backup_dir/secrets"

mkdir -p "$db_dir" "$uploads_dir" "$manifest_dir" "$n8n_dir" "$secrets_dir"

db_file="$db_dir/${DB_NAME}_$timestamp.sql.gz"
uploads_file="$uploads_dir/uploads_$timestamp.tar.gz"
n8n_file="$n8n_dir/n8n_postgres_$timestamp.sql.gz"
secrets_file="$secrets_dir/secrets_$timestamp.tar.age"
manifest_file="$manifest_dir/zhao_backup_$timestamp.sha256"

export MYSQL_PWD="$DB_PASSWORD"
mysqldump \
  --single-transaction \
  --routines \
  --events \
  --triggers \
  --no-tablespaces \
  -h"$DB_HOST" \
  -P"$DB_PORT" \
  -u"$DB_USER" \
  "$DB_NAME" | gzip -9 > "$db_file"
unset MYSQL_PWD

if [[ -d "$UPLOADS_DIR" ]]; then
  tar -C "$(dirname "$UPLOADS_DIR")" -czf "$uploads_file" "$(basename "$UPLOADS_DIR")"
else
  echo "Uploads directory does not exist: $UPLOADS_DIR" >&2
  exit 3
fi

# A failing extra must not cost us the offsite copy of the main database, so it
# is only recorded here; the script still exits 5 (and alerts) at the very end.
extras_failed=0

n8n_status="skipped (N8N_POSTGRES_CONTAINER empty)"
if [[ -n "$N8N_POSTGRES_CONTAINER" ]]; then
  if backup_n8n_db "$n8n_file"; then
    n8n_status="database dumped"
  else
    n8n_status="FAILED"
    extras_failed=1
  fi
fi

secrets_status="NOT backed up (BACKUP_AGE_RECIPIENT is not set)"
if [[ -n "$BACKUP_AGE_RECIPIENT" ]]; then
  if backup_secrets_bundle "$secrets_file"; then
    secrets_status="encrypted bundle created"
  else
    secrets_status="FAILED"
    extras_failed=1
  fi
fi

(
  cd "$backup_dir"
  sha256sum db/*.sql.gz uploads/*.tar.gz > "$manifest_file"
  for extra in "$n8n_file" "$secrets_file"; do
    [[ ! -f "$extra" ]] || sha256sum "${extra#"$backup_dir"/}" >> "$manifest_file"
  done
)

if [[ -n "${RCLONE_DEST:-}" ]]; then
  if ! command -v "$RCLONE_BIN" >/dev/null 2>&1; then
    echo "RCLONE_DEST is set but RCLONE_BIN is not executable: $RCLONE_BIN" >&2
    exit 4
  fi

  remote_backup_dir="$RCLONE_DEST/scheduled-$timestamp"
  "$RCLONE_BIN" copyto "$db_file" "$remote_backup_dir/db/$(basename "$db_file")" --checksum
  "$RCLONE_BIN" copyto "$uploads_file" "$remote_backup_dir/uploads/$(basename "$uploads_file")" --checksum
  "$RCLONE_BIN" copyto "$manifest_file" "$remote_backup_dir/manifests/$(basename "$manifest_file")" --checksum
  [[ ! -f "$n8n_file" ]] ||
    "$RCLONE_BIN" copyto "$n8n_file" "$remote_backup_dir/n8n/$(basename "$n8n_file")" --checksum
  [[ ! -f "$secrets_file" ]] ||
    "$RCLONE_BIN" copyto "$secrets_file" "$remote_backup_dir/secrets/$(basename "$secrets_file")" --checksum
  offsite_status="uploaded to $RCLONE_DEST (checksum verified)"

  # A prune problem must not fail an otherwise good backup; it is reported in
  # the OK mail instead.
  prune_remote || echo "prune: skipped, see message above" >&2
fi

if [[ "$LOCAL_RETENTION_DAYS" =~ ^[0-9]+$ ]] && [[ "$LOCAL_RETENTION_DAYS" -gt 0 ]]; then
  find "$BACKUP_ROOT" \
    -mindepth 1 \
    -maxdepth 1 \
    -type d \
    -name 'scheduled-*' \
    -mtime +"$LOCAL_RETENTION_DAYS" \
    -print0 |
    while IFS= read -r -d '' old_backup_dir; do
      rm -rf -- "$old_backup_dir"
    done
fi

echo "Backup created: $backup_dir"

if [[ "$extras_failed" -ne 0 ]]; then
  echo "Extras incomplete: n8n: $n8n_status; secrets bundle: $secrets_status" >&2
  exit 5
fi
backup_ok=1
