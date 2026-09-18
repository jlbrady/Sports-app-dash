#!/usr/bin/env bash
#
# Local end-to-end integration check: Python research API <-> SillySportsDash.
#
# Seeds the sibling backend's deterministic **synthetic** dataset into a throwaway SQLite file
# under /tmp, serves its read-only v1 API, builds and starts this app against it with
# RESEARCH_API_BASE_URL, and asserts that the research routes and the observation-history proxy
# serve the labelled synthetic rows. With --browser it also checks desktop interactions and a
# 420px mobile layout. Nothing outside /tmp and the frontend build directory is written, and no
# live data, credentials or provider quota are used.
#
# Usage:
#   scripts/verify-integration.sh [--skip-build] [--browser] [--api-port N] [--app-port N] [--keep]
#
# Environment:
#   RESEARCH_BACKEND_DIR   sibling research repository
#                          (default: ../../novig-fair-value-research, i.e. a sibling of this repo)
#   CHROME_BIN             chromium binary for --browser (default: /snap/bin/chromium)
#
# Exit status is 0 only when every assertion passes.

set -u -o pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="${RESEARCH_BACKEND_DIR:-$ROOT_DIR/../../novig-fair-value-research}"
# Per-invocation high ports avoid accidentally testing a stale server from an earlier run.
API_PORT=$((18000 + $$ % 1000))
APP_PORT=$((19000 + $$ % 1000))
PROBE_PORT=$((20000 + $$ % 1000))
SKIP_BUILD=0
RUN_BROWSER=0
KEEP_TMP=0

while [ $# -gt 0 ]; do
  case "$1" in
    --skip-build) SKIP_BUILD=1 ;;
    --browser) RUN_BROWSER=1 ;;
    --keep) KEEP_TMP=1 ;;
    --api-port) API_PORT="${2:?--api-port needs a value}"; shift ;;
    --app-port) APP_PORT="${2:?--app-port needs a value}"; shift ;;
    -h|--help) sed -n '2,20p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

API_BASE="http://127.0.0.1:$API_PORT"
APP_BASE="http://127.0.0.1:$APP_PORT"
CHROME_BIN="${CHROME_BIN:-/snap/bin/chromium}"
PYTHON="$BACKEND_DIR/.venv/bin/python"
UVICORN="$BACKEND_DIR/.venv/bin/uvicorn"
WORK_DIR="$(mktemp -d /tmp/nfr-e2e-XXXXXX)"
DB_FILE="$WORK_DIR/research.db"

FAILURES=0
API_PID=""
APP_PID=""
CHROME_PID=""

cleanup() {
  for pid in "$CHROME_PID" "$APP_PID" "$API_PID"; do
    if [ -n "$pid" ]; then
      kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null
    fi
  done
  sleep 0.2
  for pid in "$CHROME_PID" "$APP_PID" "$API_PID"; do
    if [ -n "$pid" ]; then
      kill -KILL -- "-$pid" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null
  if [ "$KEEP_TMP" = "1" ]; then
    echo "kept: $WORK_DIR"
  else
    rm -rf "$WORK_DIR"
  fi
}
trap cleanup EXIT

pass() { echo "  ok   $1"; }
fail() { echo "  FAIL $1"; FAILURES=$((FAILURES + 1)); }

check_status() {
  local url="$1" label="$2" expected="${3:-200}"
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$url" || echo 000)"
  if [ "$code" = "$expected" ]; then pass "$label -> $code"; else fail "$label -> $code (wanted $expected)"; fi
}

check_contains() {
  local url="$1" needle="$2" label="$3"
  if curl -s --max-time 20 "$url" | grep -qF -- "$needle"; then
    pass "$label"
  else
    fail "$label (missing \"$needle\" in $url)"
  fi
}

wait_for_http() {
  local url="$1" name="$2" tries="${3:-60}"
  local i=0
  while [ "$i" -lt "$tries" ]; do
    if curl -fsS -o /dev/null --max-time 3 "$url" 2>/dev/null; then return 0; fi
    i=$((i + 1))
    sleep 1
  done
  echo "  FAIL $name did not become ready ($url)" >&2
  return 1
}

echo "== preconditions"
echo "  backend: $BACKEND_DIR"
for path in "$PYTHON" "$UVICORN" "$BACKEND_DIR/scripts/seed_demo_data.py"; do
  if [ -e "$path" ]; then pass "found $path"; else fail "missing $path"; fi
done
if [ "$FAILURES" -gt 0 ]; then echo "cannot continue"; exit 1; fi

echo "== backend: seed the synthetic store"
export DATABASE_URL="sqlite:///$DB_FILE"
export PYTHONPATH="$BACKEND_DIR/src"
export PYTHONDONTWRITEBYTECODE=1
if (cd "$BACKEND_DIR" && "$PYTHON" -B scripts/init_db.py >"$WORK_DIR/init.log" 2>&1); then
  pass "init_db"
else
  fail "init_db (see $WORK_DIR/init.log)"; sed -n '1,20p' "$WORK_DIR/init.log"
fi
if (cd "$BACKEND_DIR" && "$PYTHON" -B scripts/seed_demo_data.py --reset >"$WORK_DIR/seed.log" 2>&1); then
  pass "seed_demo_data --reset"
else
  fail "seed_demo_data --reset"; sed -n '1,20p' "$WORK_DIR/seed.log"
fi

echo "== backend: start the read-only v1 API on $API_PORT"
(
  cd "$BACKEND_DIR" &&
    API_DEFAULT_ENVIRONMENT=all exec setsid "$UVICORN" nfr.api.app:create_app \
      --factory --host 127.0.0.1 --port "$API_PORT" --log-level warning
) >"$WORK_DIR/uvicorn.log" 2>&1 &
API_PID=$!
wait_for_http "$API_BASE/api/v1/health" "uvicorn" || { sed -n '1,30p' "$WORK_DIR/uvicorn.log"; exit 1; }

echo "== backend assertions (synthetic data only)"
curl -s --max-time 20 "$API_BASE/api/v1/health" > "$WORK_DIR/health.json"
"$PYTHON" - "$WORK_DIR/health.json" <<'PY' || FAILURES=$((FAILURES + 1))
import json, sys
health = json.load(open(sys.argv[1]))
assert health["status"] == "ok", health
assert health["data_environment"] == "synthetic", health
print(f"  ok   health: status={health['status']} env={health['data_environment']} schema={health['schema_version']}")
PY

curl -s --max-time 20 "$API_BASE/api/v1/opportunities?environment=all&limit=50" > "$WORK_DIR/opportunities.json"
OPPORTUNITY_ID="$("$PYTHON" - "$WORK_DIR/opportunities.json" <<'PY'
import json, sys
page = json.load(open(sys.argv[1]))
items = page["items"]
assert items, "no opportunities returned"
multi = [i for i in items if i["status"] == "active" and i["observation_count"] > 1]
assert multi, "no active opportunity with more than one observation"
print(multi[0]["opportunity_id"])
PY
)" || fail "could not resolve a multi-observation opportunity"
if [ -n "${OPPORTUNITY_ID:-}" ]; then
  pass "multi-observation opportunity: $OPPORTUNITY_ID"
  curl -s --max-time 20 "$API_BASE/api/v1/opportunities/$OPPORTUNITY_ID/observations?limit=50" \
    > "$WORK_DIR/observations.json"
  "$PYTHON" - "$WORK_DIR/observations.json" "$OPPORTUNITY_ID" <<'PY' || FAILURES=$((FAILURES + 1))
import json, sys
page = json.load(open(sys.argv[1]))
items, expected_id = page["items"], sys.argv[2]
assert len(items) > 1, page
assert all(row["opportunity_id"] == expected_id for row in items), "history leaked a census row"
assert all(row["data_environment"] == "synthetic" for row in items), "non-synthetic row in the synthetic seed"
assert all(row["observed_at"].endswith("Z") for row in items), "timestamps are not UTC ISO-8601"
print(f"  ok   observations: {len(items)} rows, all synthetic and opportunity-scoped")
PY
fi

if [ "$FAILURES" -gt 0 ]; then
  echo "backend assertions failed; stopping before the frontend build"
  exit 1
fi

echo "== frontend: build and start on $APP_PORT against the API"
export RESEARCH_API_BASE_URL="$API_BASE"
export RESEARCH_API_ENVIRONMENT=all
cd "$ROOT_DIR"
if [ "$SKIP_BUILD" = "1" ]; then
  pass "build skipped (--skip-build)"
elif npm run build >"$WORK_DIR/build.log" 2>&1; then
  pass "npm run build"
else
  fail "npm run build"; tail -30 "$WORK_DIR/build.log"; exit 1
fi

setsid npx next start -p "$APP_PORT" >"$WORK_DIR/next.log" 2>&1 &
APP_PID=$!
wait_for_http "$APP_BASE/" "next start" || { tail -30 "$WORK_DIR/next.log"; exit 1; }

echo "== frontend assertions"
check_status "$APP_BASE/" "board route"
check_status "$APP_BASE/api/dashboard" "dashboard API"
for route in /research /research/history /research/observations /research/trades /research/performance; do
  check_status "$APP_BASE$route" "$route"
done
check_contains "$APP_BASE/research" "Python API" "/research is reading the Python API"
check_contains "$APP_BASE/research" "synthetic" "/research labels the synthetic environment"
# The monitoring panel must render the backend's operational state, not a placeholder.
check_contains "$APP_BASE/research" "Research system" "/research renders the monitoring panel"
check_contains "$APP_BASE/research" "Budget this window" "/research shows backend budget consumption"
check_contains "$APP_BASE/research" "Window resets" "/research shows the next budget window"
check_contains "$APP_BASE/research" "Windows rolled" "/research shows budget rollovers"
check_contains "$APP_BASE/research" "Prospective paper record" "/research shows the prospective paper record"
check_contains \
  "$APP_BASE/research" \
  "Recent prospective decisions" \
  "/research shows recent prospective decisions"
check_contains \
  "$APP_BASE/research" \
  "No prospective decisions have been recorded yet" \
  "/research explains an empty prospective ledger"
check_contains "$APP_BASE/research" "Positive net EV" "/research separates raw edge from net EV"
check_contains \
  "$APP_BASE/research" \
  "No positive net-EV opportunity is present" \
  "/research explains the cost-negative opportunity state"
check_contains \
  "$APP_BASE/research/history" \
  "latest observation shows no positive raw edge" \
  "/research/history shows the backend lifecycle reason"
check_contains "$APP_BASE/research/observations" "Observation census" \
  "/research/observations renders the evidence census"
check_contains "$APP_BASE/research/observations" "Unattached census" \
  "/research/observations explains unattached evidence"
if curl -s --max-time 20 "$APP_BASE/research" | grep -qF "Operational monitoring is unavailable"; then
  fail "/research reported monitoring unavailable while the API was live"
else
  pass "/research did not fall back for monitoring while the API was live"
fi

if [ -n "${OPPORTUNITY_ID:-}" ]; then
  curl -s --max-time 20 "$APP_BASE/api/research/opportunities/$OPPORTUNITY_ID/observations" \
    > "$WORK_DIR/proxy.json"
  "$PYTHON" - "$WORK_DIR/proxy.json" <<'PY' || FAILURES=$((FAILURES + 1))
import json, sys
payload = json.load(open(sys.argv[1]))
assert payload["source"] == "python-api", payload
assert payload["error"] is None, payload
items = payload["items"]
assert len(items) > 1, payload
print(f"  ok   observation proxy: source={payload['source']} rows={len(items)}")
PY
fi

if [ "$RUN_BROWSER" = "1" ]; then
  echo "== browser probe (headless Chromium over CDP)"
  setsid "$CHROME_BIN" --headless=new --no-sandbox --disable-gpu --remote-debugging-port="$PROBE_PORT" \
    --user-data-dir="$WORK_DIR/chrome" about:blank >"$WORK_DIR/chromium.log" 2>&1 &
  CHROME_PID=$!
  if wait_for_http "http://127.0.0.1:$PROBE_PORT/json/version" "chromium" 30; then
    if PROBE_ENDPOINT="http://127.0.0.1:$PROBE_PORT" PROBE_BASE="$APP_BASE" \
      PROBE_OUT_DIR="$WORK_DIR/ui-verify" node scripts/verify-ui.mjs full; then
      pass "verify-ui full"
    else
      fail "verify-ui full"
    fi
    if PROBE_ENDPOINT="http://127.0.0.1:$PROBE_PORT" PROBE_BASE="$APP_BASE" \
      PROBE_OUT_DIR="$WORK_DIR/ui-verify" node scripts/verify-ui.mjs interactions; then
      pass "verify-ui interactions"
    else
      fail "verify-ui interactions"
    fi
    if PROBE_ENDPOINT="http://127.0.0.1:$PROBE_PORT" PROBE_BASE="$APP_BASE" \
      PROBE_OUT_DIR="$WORK_DIR/ui-verify" PROBE_MOBILE=1 \
      PROBE_WIDTH=420 PROBE_HEIGHT=900 node scripts/verify-ui.mjs full; then
      pass "verify-ui mobile full"
    else
      fail "verify-ui mobile full"
    fi
  else
    fail "chromium did not start"; tail -5 "$WORK_DIR/chromium.log"
  fi
fi

echo
if [ "$FAILURES" -eq 0 ]; then
  echo "integration check passed (synthetic seed, local API, local build)"
  exit 0
fi
echo "integration check failed: $FAILURES assertion(s)"
exit 1
