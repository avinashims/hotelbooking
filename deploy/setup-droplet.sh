#!/usr/bin/env bash
set -euo pipefail

# Run on the DigitalOcean droplet as root:
#   curl -fsSL https://raw.githubusercontent.com/<you>/<repo>/main/deploy/setup-droplet.sh | bash -s -- https://github.com/<you>/<repo>.git
# Or after cloning:
#   bash deploy/setup-droplet.sh https://github.com/<you>/<repo>.git

REPO_URL="${1:-}"
APP_DIR=/opt/hotelbooking
APP_PORT="${APP_PORT:-9000}"

if [ -z "$REPO_URL" ] && [ ! -d "$APP_DIR/.git" ]; then
  echo "Usage: $0 <git-repo-url>"
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y git ca-certificates curl

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi

if command -v ufw >/dev/null 2>&1; then
  ufw allow "${APP_PORT}/tcp" || true
fi

if [ ! -d "$APP_DIR/.git" ]; then
  git clone "$REPO_URL" "$APP_DIR"
elif [ -n "$REPO_URL" ]; then
  git -C "$APP_DIR" remote set-url origin "$REPO_URL"
  git -C "$APP_DIR" fetch origin
  git -C "$APP_DIR" checkout main
  git -C "$APP_DIR" reset --hard origin/main
fi

cd "$APP_DIR"
chmod +x deploy/deploy.sh deploy/setup-droplet.sh

if [ ! -f .env.production ]; then
  cp .env.production.example .env.production
  JWT="$(openssl rand -hex 32)"
  sed -i "s/change-this-to-a-long-random-secret/${JWT}/" .env.production
  echo "Created ${APP_DIR}/.env.production — edit Razorpay keys if you use payments."
fi

docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production exec -T api node src/seed.js

IP="$(hostname -I | awk '{print $1}')"
echo
echo "Hotel booking is up at http://${IP}:${APP_PORT}"
echo "Health: http://${IP}:${APP_PORT}/api/health"
echo "Login: guest@hotelbooking.dev / guest123"
echo
echo "Next: add GitHub Actions secrets so pushes to main redeploy this server:"
echo "  DROPLET_HOST = $(curl -fsS https://ifconfig.me || echo YOUR_SERVER_IP)"
echo "  DROPLET_USER = root"
echo "  DROPLET_SSH_KEY = private key that can SSH into this server"
