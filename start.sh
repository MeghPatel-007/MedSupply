#!/bin/sh
set -eu

cd /app
uvicorn ai_engine.main:app --host 127.0.0.1 --port 8000 &
api_pid=$!

cd /app/web
HOSTNAME=0.0.0.0 PORT="${PORT:-8080}" node server.js &
web_pid=$!

stop_services() {
  kill "$web_pid" "$api_pid" 2>/dev/null || true
  wait "$web_pid" "$api_pid" 2>/dev/null || true
}
trap stop_services EXIT INT TERM

wait "$web_pid"
