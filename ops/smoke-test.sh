#!/usr/bin/env bash
# Post-deploy smoke test for the backend API. Read-only: four GET requests, no
# logins, nothing is written (a login attempt would leave an audit-log row).
#
# Usage: ops/smoke-test.sh <api-base-url>
#   ops/smoke-test.sh http://127.0.0.1:3002/api      # on the prod host
#   ops/smoke-test.sh https://api.zhaosfamily.com/api
#
# Exit 0 when every check passes, 1 when any fails, 2 on bad usage.
# The deploy workflow runs it after the health gate; a failure rolls back the
# image (migrations are not reverted).
set -uo pipefail

BASE="${1:-}"
if [[ -z "$BASE" ]]; then
  echo "usage: $0 <api-base-url>" >&2
  exit 2
fi
BASE="${BASE%/}"

readonly MAX_TIME_SECONDS=10
failures=0

# fetch <path> -> sets STATUS and BODY; STATUS is 000 when the request failed.
fetch() {
  local out
  out="$(curl -s --max-time "$MAX_TIME_SECONDS" -w $'\n%{http_code}' "$BASE$1" 2>/dev/null)" || true
  STATUS="${out##*$'\n'}"
  BODY="${out%$'\n'*}"
  [[ "$STATUS" =~ ^[0-9]{3}$ ]] || STATUS=000
}

pass() { echo "ok   - $1"; }
fail() { echo "FAIL - $1 ($2)"; failures=$((failures + 1)); }

# 1. Health: process up and database reachable.
fetch /health
if [[ "$STATUS" == 200 && "$BODY" == *'"database":"up"'* ]]; then
  pass "health: 200 and database up"
else
  fail "health: expected 200 with database up" "status $STATUS"
fi

# 2. Public read that goes through the database and serialization.
fetch /restaurants
if [[ "$STATUS" == 200 && "$BODY" == \[*'"id"'* ]]; then
  pass "restaurants (public list): 200 with at least one item"
else
  fail "restaurants (public list): expected 200 with a non-empty list" "status $STATUS"
fi

# 3 and 4. The auth guard is on: no token must give 401, not 200 and not 5xx.
for path in /orders /auth/me; do
  fetch "$path"
  if [[ "$STATUS" == 401 ]]; then
    pass "$path without a token: 401"
  else
    fail "$path without a token: expected 401" "status $STATUS"
  fi
done

if ((failures)); then
  echo "smoke test: $failures check(s) failed against $BASE" >&2
  exit 1
fi
echo "smoke test: all checks passed against $BASE"
