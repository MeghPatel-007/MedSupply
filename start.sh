#!/bin/sh
set -eu

cd /app
uvicorn ai_engine.main:app --host 127.0.0.1 --port 8000 &
api_pid=$!

attempt=0
until python -c 'from urllib.request import urlopen; urlopen("http://127.0.0.1:8000/health", timeout=1)' >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 50 ]; then
    echo "AI engine did not become ready." >&2
    exit 1
  fi
  sleep 0.2
done

cd /app/web
HOSTNAME=0.0.0.0 PORT="${PORT:-8080}" node server.js &
web_pid=$!

stop_services() {
  kill "$web_pid" "$api_pid" 2>/dev/null || true
  wait "$web_pid" "$api_pid" 2>/dev/null || true
}
trap stop_services EXIT INT TERM

wait "$web_pid"
