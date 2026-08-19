#!/usr/bin/env bash
set -euo pipefail

cd /opt/hotelbooking

if [ -d .git ]; then
  git fetch origin
  git checkout "${DEPLOY_BRANCH:-main}"
  git reset --hard "origin/${DEPLOY_BRANCH:-main}"
fi

docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production up -d --build
docker image prune -f

echo "Deployed hotelbooking on port ${APP_PORT:-9000}"
