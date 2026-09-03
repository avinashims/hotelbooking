#!/usr/bin/env bash
set -euo pipefail

# Production deploy entrypoint. Uses blue-green when docker-compose.app.yml exists.

cd /opt/hotelbooking

if [ -f deploy/blue-green.sh ] && [ -f docker-compose.app.yml ]; then
  exec bash deploy/blue-green.sh deploy
fi

# Legacy single-stack deploy (fallback)
set -euo pipefail

if [ -d .git ]; then
  git fetch origin
  git checkout "${DEPLOY_BRANCH:-main}"
  git reset --hard "origin/${DEPLOY_BRANCH:-main}"
fi

if [ -f .env.images ]; then
  set -a
  # shellcheck disable=SC1091
  source .env.images
  set +a
fi

if [ -n "${GHCR_TOKEN:-}" ]; then
  echo "${GHCR_TOKEN}" | docker login ghcr.io -u "${GHCR_USER:-github}" --password-stdin
fi

COMPOSE=(docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production)
if [ -f .env.images ]; then
  COMPOSE+=(--env-file .env.images)
fi

if [ "${PULL_IMAGES:-false}" = "true" ]; then
  "${COMPOSE[@]}" pull api web
  "${COMPOSE[@]}" up -d --remove-orphans --no-build
else
  "${COMPOSE[@]}" up -d --remove-orphans --build
fi

docker image prune -f

APP_PORT_VALUE="$(grep -E '^APP_PORT=' .env.production | cut -d= -f2- || true)"
PORT="${APP_PORT_VALUE:-${APP_PORT:-9000}}"

echo "Waiting for health check on port ${PORT}..."
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
    echo "Deployed hotelbooking on port ${PORT}"
    "${COMPOSE[@]}" ps
    exit 0
  fi
  sleep 2
done

echo "Containers are up but /api/health did not pass. Recent API logs:"
"${COMPOSE[@]}" logs --tail 80 api
exit 1
