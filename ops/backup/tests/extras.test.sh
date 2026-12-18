#!/usr/bin/env bash
# End-to-end tests of zhao-backup.sh with the n8n dump and the secrets bundle.
# docker, mysqldump and curl are stubs; age, rclone and tar are real. Run on the
# same Ubuntu release as production, because the age version matters:
#   docker run --rm -v "$PWD/ops/backup:/ops:ro" ubuntu:26.04 bash -c \
#     'apt-get update -qq && apt-get install -y -qq rclone age >/dev/null && /ops/tests/extras.test.sh'
set -uo pipefail
export RCLONE_CONFIG=/dev/null

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
failures=0
check() { # name expected actual
  if [[ "$2" == "$3" ]]; then echo "ok   - $1"; else echo "FAIL - $1 (expected '$2', got '$3')"; failures=$((failures + 1)); fi
}

W="$(mktemp -d)"
export W
mkdir -p "$W/bin" "$W/up" "$W/n8n" "$W/tmp"
echo hi >"$W/up/f"
echo COMPOSE >"$W/n8n/docker-compose.yml"
echo N8N_X=PLAIN_N8N >"$W/n8n/.env"
echo BREVO_API_KEY=PLAIN_BACKEND >"$W/backend.env"
cat >"$W/bin/docker" <<'STUB'
#!/usr/bin/env bash
case "$2" in
  n8n-postgres) echo "CREATE TABLE workflow_entity();" ;;
  n8n) echo '{"encryptionKey":"PLAIN_KEY"}' ;;
  *) echo "partial output"; exit 1 ;;
esac
STUB
printf '#!/usr/bin/env bash\necho "-- dump"\n' >"$W/bin/mysqldump"
cat >"$W/bin/curl" <<'STUB'
#!/usr/bin/env bash
cat >/dev/null
for a in "$@"; do [[ "$a" != \{* ]] || echo "$a" >>"$W/mail.log"; done
STUB
chmod +x "$W"/bin/*

run() { # case-name extra-env-lines ; sets rc, files (remote listing), mail
  local dir="$W/$1"
  mkdir -p "$dir/local" "$dir/remote"
  cat >"$dir/env" <<CONF
DB_PASSWORD=x
BACKUP_ROOT=$dir/local
RCLONE_DEST=$dir/remote
UPLOADS_DIR=$W/up
BACKEND_ENV_FILE=$W/backend.env
N8N_DIR=$W/n8n
BACKUP_ALERT_EMAIL=ops@example.test
BREVO_API_KEY=k
BACKUP_MAIL_FROM=n@example.test
$2
CONF
  : >"$W/mail.log"
  TMPDIR="$W/tmp" PATH="$W/bin:$PATH" ZHAO_BACKUP_ENV_FILE="$dir/env" "$HERE/zhao-backup.sh" >"$dir/log" 2>&1
  rc=$?
  files="$(cd "$dir/remote" && find . -type f | cut -d/ -f3 | sort | paste -sd' ' -)"
  mail="$(cat "$W/mail.log")"
}
plaintext_hits() { grep -rlE 'PLAIN_(KEY|N8N|BACKEND)' "$W/$1/local" "$W/$1/remote" | wc -l | tr -d ' '; }
mail_has() { [[ "$mail" == *"$1"* ]] && echo yes || echo no; }

age-keygen -o "$W/id.key" 2>/dev/null
pub="$(age-keygen -y "$W/id.key")"

run nokey ""
check "no key: succeeds" 0 "$rc"
check "no key: n8n uploaded, no secrets" "db manifests n8n uploads" "$files"
check "no key: mail says secrets are missing" yes "$(mail_has 'Secrets bundle: NOT backed up')"

run key "BACKUP_AGE_RECIPIENT=$pub"
check "key: succeeds" 0 "$rc"
check "key: everything uploaded" "db manifests n8n secrets uploads" "$files"
check "key: no plaintext secret in backup or remote" 0 "$(plaintext_hits key)"
bundle="$(find "$W/key/remote" -name '*.tar.age')"
mkdir "$W/out" && age -d -i "$W/id.key" "$bundle" | tar -C "$W/out" -xf -
check "key: bundle contents" "backend.env n8n-config n8n-docker-compose.yml n8n.env" "$(ls "$W/out" | paste -sd' ' -)"
check "key: n8n key restored intact" '{"encryptionKey":"PLAIN_KEY"}' "$(cat "$W/out/n8n-config")"
check "key: manifest verifies" 0 "$(cd "$W"/key/remote/scheduled-* && sha256sum -c --quiet manifests/*.sha256 >&2; echo $?)"

run badkey "BACKUP_AGE_RECIPIENT=age1notakey"
check "bad key: exits 5" 5 "$rc"
check "bad key: database and n8n still uploaded" "db manifests n8n uploads" "$files"
check "bad key: failure mail names the bundle" yes "$(mail_has 'Secrets bundle: FAILED')"
check "bad key: no plaintext secret left behind" 0 "$(plaintext_hits badkey)"

run non8n "N8N_POSTGRES_CONTAINER=missing"
check "n8n dump fails: exits 5" 5 "$rc"
check "n8n dump fails: database still uploaded, no partial dump" "db manifests uploads" "$files"
check "n8n dump fails: failure mail" yes "$(mail_has 'BACKUP FAILED')"

run nostage "BACKUP_AGE_RECIPIENT=$pub
BACKEND_ENV_FILE=$W/does-not-exist"
check "secret file missing: exits 5, no partial bundle" "5 db manifests n8n uploads" "$rc $files"
check "no plaintext staging directory left" 0 "$(find "$W/tmp" -mindepth 1 | wc -l | tr -d ' ')"

if ((failures > 0)); then echo "$failures check(s) failed"; exit 1; fi
echo "all checks passed"
