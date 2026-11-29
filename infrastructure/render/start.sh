#!/bin/bash
set -euo pipefail

export WEB_ORIGINS="${WEB_ORIGINS:-${RENDER_EXTERNAL_URL:-http://localhost:${PORT:-10000}}}"
export SPEED_SESSION_MIB=8
export SPEED_DAILY_MIB=96
export SERVER_NAME="Zyphrate public preview"
export SERVER_REGION="Singapore"

SPEED_ADDR=127.0.0.1:8080 speed-engine &
speed_pid=$!
uvicorn app.main:app --host 127.0.0.1 --port 8000 --root-path /api --no-proxy-headers --no-access-log --limit-concurrency 24 &
api_pid=$!
HOSTNAME=127.0.0.1 PORT=3000 node /web/apps/web/server.js &
web_pid=$!
caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &
gateway_pid=$!

shutdown() {
  kill "$gateway_pid" "$web_pid" "$api_pid" "$speed_pid" 2>/dev/null || true
  wait || true
}

trap shutdown EXIT
trap 'exit 143' TERM
trap 'exit 130' INT
wait -n "$gateway_pid" "$web_pid" "$api_pid" "$speed_pid"
