#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

usage() {
  cat <<'USAGE'
Usage: ./run.sh [command]

  (none)   DynamoDB Local on :8771 + API on http://localhost:8770 + site on http://localhost:5174
  api      DynamoDB Local + API only
  test     content check, frontend tests and backend tests
  reset    delete local DynamoDB data
USAGE
}

JVM_OPTS="-Djava.net.preferIPv4Stack=true"
QUARKUS_OPTS=(-Dquarkus.analytics.disabled=true -Dquarkus.console.enabled=false)

start_dynamodb() {
  tools/dynamodb-local.sh install
  if curl -s -o /dev/null http://127.0.0.1:8771; then
    echo "DynamoDB Local already running on :8771"
    return
  fi
  tools/dynamodb-local.sh start >/dev/null 2>&1 &
  PIDS+=($!)
  for _ in $(seq 1 30); do
    curl -s -o /dev/null http://127.0.0.1:8771 && return
    sleep 0.5
  done
  echo "DynamoDB Local did not start" >&2
  exit 1
}

PIDS=()
cleanup() {
  for pid in "${PIDS[@]}"; do
    pkill -P "$pid" 2>/dev/null || true
    kill "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT

case "${1:-}" in
  "")
    ;;
  api)
    start_dynamodb
    ./mvnw -q -pl backend -am install -DskipTests
    (cd backend && ../mvnw quarkus:dev -Djvm.args="$JVM_OPTS" -Dquarkus.analytics.disabled=true)
    exit 0
    ;;
  test)
    tools/dynamodb-local.sh install
    [[ -d frontend/node_modules ]] || (cd frontend && npm ci --no-audit --no-fund)
    node tools/content-check/check.ts
    (cd frontend && npm test)
    ./mvnw -B verify
    exit 0
    ;;
  reset)
    tools/dynamodb-local.sh reset
    exit 0
    ;;
  -h|--help|help)
    usage
    exit 0
    ;;
  *)
    usage
    exit 1
    ;;
esac

[[ -d frontend/node_modules ]] || (cd frontend && npm ci --no-audit --no-fund)
start_dynamodb

run_api() {
  while true; do
    ./mvnw -q -pl backend -am install -DskipTests || true
    (cd backend && ../mvnw -q quarkus:dev -Djvm.args="$JVM_OPTS" "${QUARKUS_OPTS[@]}" </dev/null) || true
    echo "API stopped, starting it again ..."
    sleep 2
  done
}

run_api &
PIDS+=($!)

echo "Waiting for the API on http://localhost:8770 ..."
for _ in $(seq 1 120); do
  curl -sf http://127.0.0.1:8770/api/version >/dev/null 2>&1 && break
  sleep 1
done

echo "Open http://localhost:5174"
cd frontend
npm run dev -- --host 127.0.0.1
