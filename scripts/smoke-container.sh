#!/bin/sh
set -eu

root_dir=$(CDPATH= cd "$(dirname "$0")/.." && pwd)
image=${IMAGE:-medsupply:smoke}
name="medsupply-smoke-$$"
port=${PORT:-18080}
secret=${BETTER_AUTH_SECRET:-$(python -c 'import secrets; print(secrets.token_urlsafe(32))')}

cleanup() {
  docker rm -f "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

cd "$root_dir"
docker build -t "$image" .
docker run -d --rm --name "$name" \
  -p "127.0.0.1:${port}:8080" \
  -e PORT=8080 \
  -e BETTER_AUTH_SECRET="$secret" \
  -e BETTER_AUTH_URL="http://localhost:${port}" \
  "$image" >/dev/null

attempt=0
until curl --fail --silent "http://127.0.0.1:${port}/health" >/dev/null \
  && curl --fail --silent "http://127.0.0.1:${port}/" >/dev/null; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    docker logs "$name" >&2
    echo "Container health check timed out." >&2
    exit 1
  fi
  sleep 1
done

printf 'Container smoke passed: GET /health and GET / returned HTTP 200.\n'
