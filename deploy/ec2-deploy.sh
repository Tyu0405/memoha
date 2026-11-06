#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/srv/memoha"
COMPOSE_ARGS="-f compose.prod.yml -f compose.ec2.yml --env-file .env.production"

echo "=== [1/5] Pulling latest changes from git ==="
cd "$APP_DIR"
git fetch origin feature/memoha-events-reminders
git pull origin feature/memoha-events-reminders

echo "=== [2/5] Building application container (memoha:release) ==="
docker build -t memoha:release .

echo "=== [3/5] Running database migrations ==="
docker compose $COMPOSE_ARGS run --rm migrate

echo "=== [4/5] Deploying web and worker containers ==="
docker compose $COMPOSE_ARGS up -d --no-deps web worker

echo "=== [5/5] Verifying health ==="
for i in {1..15}; do
  if curl -fsS http://127.0.0.1:3000/api/health > /dev/null 2>&1; then
    echo "Health check passed: Memoha is healthy!"
    docker compose $COMPOSE_ARGS ps
    exit 0
  fi
  echo "Waiting for health endpoint... ($i/15)"
  sleep 2
done

echo "Health check timed out!" >&2
docker compose $COMPOSE_ARGS logs --tail 30 web
exit 1
