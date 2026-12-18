#!/usr/bin/env bash
# Tests for retention.sh and the prune step of zhao-backup.sh.
# Needs bash, rclone, tar, gzip. Run in a throwaway container, for example:
#   docker run --rm -v "$PWD/ops/backup:/ops" ubuntu:24.04 bash -c \
#     'apt-get update -qq && apt-get install -y -qq rclone >/dev/null && /ops/tests/retention.test.sh'
set -uo pipefail
export RCLONE_CONFIG=/dev/null

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../retention.sh
source "$HERE/retention.sh"

failures=0
check() { # name expected actual
  if [[ "$2" == "$3" ]]; then echo "ok   - $1"; else echo "FAIL - $1 (expected '$2', got '$3')"; failures=$((failures + 1)); fi
}

daily_names() { # first_day count  -> scheduled-YYYYMMDD_023001/
  local i
  for ((i = 0; i < $2; i++)); do
    printf 'scheduled-%s_023001/\n' "$(date -u -d "$1 +$i days" +%Y%m%d)"
  done
}

# --- selector -----------------------------------------------------------------
# The real production listing: daily from 2026-07-28 to 2026-12-08 plus one
# extra manual run on the last day.
listing="$( { daily_names 2026-07-28 134; echo 'scheduled-20261208_141107/'; } )"
victims="$(select_prunable 20261109 <<<"$listing")"

check "135 backups in the sample" 135 "$(grep -c . <<<"$listing")"
check "99 victims with a 30-day window" 99 "$(grep -c . <<<"$victims")"
check "oldest victim is the day after the first monthly keeper" scheduled-20260729_023001/ "$(head -n1 <<<"$victims")"
check "newest victim is the day before the window" scheduled-20261108_023001/ "$(tail -n1 <<<"$victims")"
for monthly in 20260728 20260801 20260901 20261001 20261101 20261201; do
  check "first of month $monthly is kept" 0 "$(grep -c "scheduled-${monthly}_" <<<"$victims")"
done
check "newest backup is never a victim" 0 "$(grep -c 'scheduled-20261208_141107' <<<"$victims")"
check "nothing is pruned inside the window" 0 "$(grep -cE 'scheduled-202611(09|[12][0-9]|30)|scheduled-202612' <<<"$victims")"
check "foreign names are ignored" "" "$(printf 'notes/\nscheduled-bad/\nrandom.txt\n' | select_prunable 20991231)"
check "empty input gives empty output" "" "$(select_prunable 20261109 </dev/null)"

# --- prune_remote against a local rclone remote --------------------------------
work="$(mktemp -d)"
trap 'rm -rf -- "${work:?}"' EXIT
remote="$work/remote"
mkdir -p "$remote/keep-me" "$remote/scheduled-bad"
echo x >"$remote/notes.txt"
daily_names "$(date -u -d '-100 days' +%F)" 101 | while read -r d; do mkdir -p "$remote/${d%/}/db"; echo x >"$remote/${d%/}/db/f"; done

RCLONE_DEST="$remote"
RCLONE_BIN="$(command -v rclone)"
REMOTE_RETENTION_DAYS=30
REMOTE_MIN_KEEP=14
prune_status=""
# Copy the function out of the real script so the test cannot drift from it.
source <(sed -n '/^prune_remote() {/,/^}/p' "$HERE/zhao-backup.sh")

count_backups() { find "$remote" -maxdepth 1 -type d -name 'scheduled-2*' | wc -l | tr -d ' '; }
before="$(count_backups)"

REMOTE_PRUNE_MODE=dry-run prune_remote >/dev/null
check "dry-run deletes nothing" "$before" "$(count_backups)"
check "dry-run reports what it would delete" "dry-run: would delete" "${prune_status:0:21}"

REMOTE_PRUNE_MODE=apply prune_remote >/dev/null
after="$(count_backups)"
check "apply removes backups" 1 "$((after < before))"
check "apply keeps the newest" 1 "$(find "$remote" -maxdepth 1 -name "scheduled-$(date -u +%Y%m%d)_*" | wc -l | tr -d ' ')"
check "apply keeps everything inside the window" 31 "$(find "$remote" -maxdepth 1 -type d -name 'scheduled-2*' -newermt '1970-01-01' | grep -cE "scheduled-($(for i in $(seq 0 30); do date -u -d "-$i days" +%Y%m%d; done | paste -sd'|' -))_")"
check "non-backup directory is untouched" 1 "$([[ -d "$remote/keep-me" ]] && echo 1 || echo 0)"
check "malformed scheduled-* directory is untouched" 1 "$([[ -d "$remote/scheduled-bad" ]] && echo 1 || echo 0)"
check "stray file is untouched" 1 "$([[ -f "$remote/notes.txt" ]] && echo 1 || echo 0)"

REMOTE_MIN_KEEP=1000 REMOTE_PRUNE_MODE=apply prune_remote >/dev/null 2>&1
rc=$?
check "refuses when fewer than REMOTE_MIN_KEEP would remain" 1 "$rc"
check "refusal deletes nothing" "$after" "$(count_backups)"

if (( failures > 0 )); then echo "$failures check(s) failed"; exit 1; fi
echo "all checks passed"
