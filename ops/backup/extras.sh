#!/usr/bin/env bash
# Backups beyond the MySQL dump and uploads: the n8n database and an encrypted
# bundle of the secrets needed to rebuild the stack. Sourced by zhao-backup.sh;
# defines functions only.
#
# The caller runs these in an `if`, where bash ignores `set -e`, so every step
# checks for failure itself. On failure they return 1 and leave no partial file.
#
# Needs these variables from the caller: N8N_POSTGRES_CONTAINER, N8N_CONTAINER,
# N8N_DIR, N8N_CONFIG_PATH, BACKEND_ENV_FILE, BACKUP_AGE_RECIPIENT.

# backup_n8n_db <output .sql.gz>
# The credentials inside are already encrypted by n8n with the key kept in
# n8n's config file, which is why that file is part of the secrets bundle.
backup_n8n_db() {
  local output="$1"

  docker exec "$N8N_POSTGRES_CONTAINER" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' |
    gzip -9 >"$output" || {
    echo "backup_n8n_db: pg_dump of $N8N_POSTGRES_CONTAINER failed" >&2
    rm -f -- "$output"
    return 1
  }
}

# backup_secrets_bundle <output .tar.age>
# Stages the secret files, tars them and encrypts the tar to the age public key
# in BACKUP_AGE_RECIPIENT. Only the public key lives on this server, so a stolen
# server or bucket cannot read the bundle. The plaintext stage directory is
# removed by cleanup_secret_stage (also called from the EXIT trap).
secret_stage_dir=""

cleanup_secret_stage() {
  if [[ -n "$secret_stage_dir" ]]; then
    rm -rf -- "$secret_stage_dir"
    secret_stage_dir=""
  fi
}

stage_secrets() {
  local stage="$1"

  docker exec "$N8N_CONTAINER" cat "$N8N_CONFIG_PATH" >"$stage/n8n-config" || return 1
  cp -- "$BACKEND_ENV_FILE" "$stage/backend.env" || return 1
  if [[ -f "$N8N_DIR/.env" ]]; then
    cp -- "$N8N_DIR/.env" "$stage/n8n.env" || return 1
  fi
  if [[ -f "$N8N_DIR/docker-compose.yml" ]]; then
    cp -- "$N8N_DIR/docker-compose.yml" "$stage/n8n-docker-compose.yml" || return 1
  fi
}

backup_secrets_bundle() {
  local output="$1"

  command -v age >/dev/null 2>&1 || {
    echo "backup_secrets_bundle: age is not installed" >&2
    return 1
  }

  secret_stage_dir="$(mktemp -d)" || return 1

  if ! stage_secrets "$secret_stage_dir" ||
    ! tar -C "$secret_stage_dir" -cf - . | age -r "$BACKUP_AGE_RECIPIENT" -o "$output"; then
    echo "backup_secrets_bundle: could not create the encrypted bundle" >&2
    cleanup_secret_stage
    rm -f -- "$output"
    return 1
  fi

  cleanup_secret_stage
}
