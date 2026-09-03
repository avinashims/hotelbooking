#!/usr/bin/env bash
set -euo pipefail

# Fix broken hotelbooking_net and restart blue-green stacks.
# Run on the server: bash /opt/hotelbooking/deploy/repair-blue-green.sh

APP_DIR=/opt/hotelbooking
cd "$APP_DIR"

PUBLIC_PORT="${PUBLIC_PORT:-9000}"
BLUE_PORT="${BLUE_PORT:-9001}"
GREEN_PORT="${GREEN_PORT:-9002}"

log() { echo "[repair] $*"; }

log "Stopping app stacks (data volumes are kept)..."
docker compose -p hotelbooking-blue down --remove-orphans 2>/dev/null || true
docker compose -p hotelbooking-green down --remove-orphans 2>/dev/null || true
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production down --remove-orphans 2>/dev/null || true

if docker network inspect hotelbooking_net >/dev/null 2>&1; then
  label="$(docker network inspect hotelbooking_net -f '{{index .Labels "com.docker.compose.network"}}' 2>/dev/null || true)"
  if [ "$label" != "hotelbooking_net" ]; then
    log "Recreating hotelbooking_net (was created outside compose)..."
    docker compose -p hotelbooking-data -f docker-compose.data.yml --env-file .env.production down 2>/dev/null || true
    for container in $(docker network inspect hotelbooking_net -f '{{range $k, $v := .Containers}}{{$v.Name}} {{end}}' 2>/dev/null); do
      [ -n "$container" ] && docker network disconnect -f hotelbooking_net "$container" 2>/dev/null || true
    done
    docker network rm hotelbooking_net
  fi
fi

log "Starting data stack (postgres, redis, pgadmin)..."
docker rm -f hotelbooking-pgadmin 2>/dev/null || true
docker compose -p hotelbooking-data -f docker-compose.data.yml --env-file .env.production up -d postgres redis
docker compose -p hotelbooking-data -f docker-compose.data.yml --env-file .env.production up -d pgadmin 2>/dev/null || \
  log "pgAdmin skipped (port 5050 may be in use — app deploy will continue)"

log "Waiting for postgres..."
for _ in $(seq 1 30); do
  if docker compose -p hotelbooking-data -f docker-compose.data.yml --env-file .env.production exec -T postgres \
    pg_isready -U hotel -d hotelbooking >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

log "Starting blue slot on 127.0.0.1:${BLUE_PORT}..."
APP_PORT="$BLUE_PORT" RUN_WORKERS=true docker compose -p hotelbooking-blue \
  -f docker-compose.app.yml --env-file .env.production up -d

log "Waiting for blue health (up to 90s)..."
for _ in $(seq 1 45); do
  if curl -fsS "http://127.0.0.1:${BLUE_PORT}/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

if ! curl -fsS "http://127.0.0.1:${BLUE_PORT}/api/health" >/dev/null 2>&1; then
  log "Blue slot unhealthy. API logs:"
  docker compose -p hotelbooking-blue -f docker-compose.app.yml --env-file .env.production logs --tail 80 api
  exit 1
fi

if ! command -v nginx >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -y
  apt-get install -y nginx
fi

sed \
  -e "s|ACTIVE_UPSTREAM|127.0.0.1:${BLUE_PORT}|g" \
  -e "s|PUBLIC_PORT|${PUBLIC_PORT}|g" \
  deploy/nginx-router.conf.template > /etc/nginx/sites-available/hotelbooking-router

mkdir -p /etc/nginx/sites-enabled
ln -sf /etc/nginx/sites-available/hotelbooking-router /etc/nginx/sites-enabled/hotelbooking-router
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx
systemctl restart nginx

echo "blue" > "$APP_DIR/.active-slot"

log "Stopping unused green slot..."
docker compose -p hotelbooking-green down --remove-orphans 2>/dev/null || true

log "Repair complete."
curl -fsS "http://127.0.0.1:${PUBLIC_PORT}/api/health"
echo
bash deploy/blue-green.sh status
