#!/usr/bin/env bash
# Tests for ops/smoke-test.sh against a throwaway fake API (python3 http.server).
# Needs bash, curl and python3. Run from anywhere: ops/tests/smoke-test.test.sh
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SMOKE="$HERE/smoke-test.sh"
failures=0
check() { # name expected actual
  if [[ "$2" == "$3" ]]; then echo "ok   - $1"; else echo "FAIL - $1 (expected '$2', got '$3')"; failures=$((failures + 1)); fi
}

W="$(mktemp -d)"
SERVER_PID=""
stop_server() { if [[ -n "$SERVER_PID" ]]; then kill "$SERVER_PID" 2>/dev/null; wait "$SERVER_PID" 2>/dev/null; fi; SERVER_PID=""; }
trap 'stop_server; rm -rf "$W"' EXIT

# Fake API. MODE env var picks which behaviour is broken; "good" is healthy.
cat >"$W/fake.py" <<'PY'
import json, os, sys
from http.server import BaseHTTPRequestHandler, HTTPServer

MODE = os.environ.get("MODE", "good")

def reply(h, code, body):
    data = body.encode()
    h.send_response(code)
    h.send_header("Content-Type", "application/json")
    h.send_header("Content-Length", str(len(data)))
    h.end_headers()
    h.wfile.write(data)

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        p = self.path
        if p == "/api/health":
            if MODE == "health500": return reply(self, 500, "{}")
            if MODE == "dbdown": return reply(self, 200, '{"status":"ok","database":"down"}')
            return reply(self, 200, '{"status":"ok","database":"up","timestamp":"x"}')
        if p == "/api/restaurants":
            if MODE == "emptylist": return reply(self, 200, "[]")
            if MODE == "list500": return reply(self, 500, "{}")
            return reply(self, 200, '[{"id":1,"name":"A"}]')
        if p in ("/api/orders", "/api/auth/me"):
            if MODE == "open": return reply(self, 200, "[]")
            if MODE == "auth500": return reply(self, 500, "{}")
            return reply(self, 401, '{"message":"ACCESS_TOKEN_REQUIRED","statusCode":401}')
        return reply(self, 404, "{}")

HTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
PY

PORT=$((20000 + RANDOM % 20000))
start() { # mode
  stop_server
  MODE="$1" python3 "$W/fake.py" "$PORT" &
  SERVER_PID=$!
  for _ in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$PORT/api/health" && return 0; sleep 0.1; done
  echo "fake server did not start" >&2; exit 2
}
run() { "$SMOKE" "http://127.0.0.1:$PORT/api" >"$W/out" 2>&1; echo $?; }

start good;       check "healthy API passes"                     0 "$(run)"
start health500;  check "health 500 fails"                       1 "$(run)"
start dbdown;     check "database not up fails"                  1 "$(run)"
start emptylist;  check "empty public list fails"                1 "$(run)"
start list500;    check "public list 500 fails"                  1 "$(run)"
start open;       check "unauthenticated access allowed fails"   1 "$(run)"
start auth500;    check "protected route 500 (not 401) fails"    1 "$(run)"

start good
check "unreachable API fails" 1 "$("$SMOKE" "http://127.0.0.1:1/api" >"$W/out" 2>&1; echo $?)"
check "missing base URL is a usage error" 2 "$("$SMOKE" >"$W/out" 2>&1; echo $?)"

start health500; run >/dev/null
grep -q "FAIL" "$W/out"; check "failure output names the failed check" 0 $?
grep -q "health" "$W/out"; check "failure output mentions health" 0 $?

echo
if ((failures)); then echo "$failures test(s) failed"; exit 1; fi
echo "all tests passed"
