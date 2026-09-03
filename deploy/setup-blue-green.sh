#!/usr/bin/env bash
set -euo pipefail

# One-time setup for blue-green deploy on the server.
# Run as root: bash /opt/hotelbooking/deploy/setup-blue-green.sh

APP_DIR=/opt/hotelbooking
REPO_URL="${1:-https://github.com/avinashims/hotelbooking.git}"
PUBLIC_PORT="${PUBLIC_PORT:-9000}"
BLUE_PORT="${BLUE_PORT:-9001}"

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y git ca-certificates curl nginx

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi

if command -v ufw >/dev/null 2>&1; then
  ufw allow "${PUBLIC_PORT}/tcp" || true
  ufw allow OpenSSH || true
fi

if [ ! -d "$APP_DIR/.git" ]; then
  git clone "$REPO_URL" "$APP_DIR"
fi

cd "$APP_DIR"
chmod +x deploy/*.sh

if [ ! -f .env.production ]; then
  cp .env.production.example .env.production
  JWT="$(openssl rand -hex 32)"
  sed -i "s/change-this-to-a-long-random-secret/${JWT}/" .env.production
fi

echo "Stopping legacy single-stack containers (volumes are kept)..."
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production down --remove-orphans 2>/dev/null || true

echo "Starting shared data stack (postgres, redis, pgadmin)..."
docker rm -f hotelbooking-pgadmin 2>/dev/null || true
docker compose -p hotelbooking-data -f docker-compose.data.yml --env-file .env.production up -d postgres redis
docker compose -p hotelbooking-data -f docker-compose.data.yml --env-file .env.production up -d pgadmin 2>/dev/null || \
  echo "pgAdmin skipped (port 5050 in use — stop old container: docker rm -f hotelbooking-pgadmin)"

echo "Deploying initial BLUE slot on 127.0.0.1:${BLUE_PORT}..."
APP_PORT="$BLUE_PORT" RUN_WORKERS=true docker compose -p hotelbooking-blue \
  -f docker-compose.app.yml --env-file .env.production up -d --build

for _ in $(seq 1 40); do
  if curl -fsS "http://127.0.0.1:${BLUE_PORT}/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

sed \
  -e "s|ACTIVE_UPSTREAM|127.0.0.1:${BLUE_PORT}|g" \
  -e "s|PUBLIC_PORT|${PUBLIC_PORT}|g" \
  deploy/nginx-router.conf.template > /etc/nginx/sites-available/hotelbooking-router

ln -sf /etc/nginx/sites-available/hotelbooking-router /etc/nginx/sites-enabled/hotelbooking-router
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx
systemctl restart nginx

echo "blue" > "$APP_DIR/.active-slot"

docker compose -p hotelbooking-blue -f docker-compose.app.yml --env-file .env.production exec -T api node src/seed.js || echo "Seed skipped (database may already contain data)"

IP="$(curl -fsS https://ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')"
echo
echo "Blue-green setup complete."
echo "App:    http://${IP}:${PUBLIC_PORT}"
echo "Health: http://${IP}:${PUBLIC_PORT}/api/health"
echo "Blue:   http://127.0.0.1:${BLUE_PORT} (internal)"
echo "Green:  http://127.0.0.1:9002 (used on next deploy)"
echo "pgAdmin: http://${IP}:5050"
echo
echo "Next: add GitHub secrets and push to main — CI/CD runs deploy/blue-green.sh"
