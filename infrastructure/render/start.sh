#!/bin/bash
set -euo pipefail

export WEB_ORIGINS="${WEB_ORIGINS:-${RENDER_EXTERNAL_URL:-http://localhost:${PORT:-10000}}}"
export SPEED_SESSION_MIB=8
export SPEED_DAILY_MIB=96
export SERVER_NAME="Zyphrate public preview"
export SERVER_REGION="Singapore"

pids=()
shutdown() {
  if (("${#pids[@]}")); then
    kill "${pids[@]}" 2>/dev/null || true
    wait || true
  fi
}
trap shutdown EXIT
trap 'exit 143' TERM
trap 'exit 130' INT

SPEED_ADDR=127.0.0.1:8080 speed-engine &
pids+=("$!")
uvicorn app.main:app --host 127.0.0.1 --port 8000 --root-path /api --no-proxy-headers --no-access-log --limit-concurrency 24 &
pids+=("$!")
HOSTNAME=127.0.0.1 PORT=3000 node /web/apps/web/server.js &
pids+=("$!")

# Wait for the internal services before opening the public port.
python - "${pids[@]}" <<'PY'
import os
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen

services = {
    "measurement engine": "http://127.0.0.1:8080/ready",
    "API and database": "http://127.0.0.1:8000/ready",
    "web": "http://127.0.0.1:3000/",
}
pids = dict(zip(services, map(int, sys.argv[1:])))
deadline = time.monotonic() + 90
pending = {}

while time.monotonic() < deadline:
    pending.clear()
    for name, url in services.items():
        try:
            os.kill(pids[name], 0)
        except ProcessLookupError:
            sys.exit(f"Startup failed: {name} exited before readiness.")
        try:
            with urlopen(url, timeout=2):
                pass
        except (URLError, OSError) as error:
            pending[name] = str(error)
    if not pending:
        break
    time.sleep(1)
else:
    details = "; ".join(f"{name}: {error}" for name, error in pending.items())
    sys.exit(f"Startup timed out waiting for {details}")

print("Internal services are ready; starting the public gateway.", flush=True)
PY

caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &
pids+=("$!")
wait -n "${pids[@]}"
