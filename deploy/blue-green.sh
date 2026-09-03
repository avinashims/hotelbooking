#!/usr/bin/env bash
set -euo pipefail

APP_DIR=/opt/hotelbooking
cd "$APP_DIR"

PUBLIC_PORT="${PUBLIC_PORT:-9000}"
BLUE_PORT="${BLUE_PORT:-9001}"
GREEN_PORT="${GREEN_PORT:-9002}"
BLUE_PROJECT="${BLUE_PROJECT:-hotelbooking-blue}"
GREEN_PROJECT="${GREEN_PROJECT:-hotelbooking-green}"
ACTIVE_FILE="${ACTIVE_FILE:-$APP_DIR/.active-slot}"
ROUTER_TEMPLATE="$APP_DIR/deploy/nginx-router.conf.template"
ROUTER_CONF="${ROUTER_CONF:-/etc/nginx/sites-available/hotelbooking-router}"
ROUTER_LINK="${ROUTER_LINK:-/etc/nginx/sites-enabled/hotelbooking-router}"

DATA_COMPOSE=(docker compose -p hotelbooking-data -f docker-compose.data.yml --env-file .env.production)
APP_COMPOSE_FILE=docker-compose.app.yml

log() { echo "[blue-green] $*"; }

require_files() {
  for f in .env.production "$APP_COMPOSE_FILE" docker-compose.data.yml "$ROUTER_TEMPLATE"; do
    if [ ! -f "$f" ]; then
      echo "Missing $f — run deploy/setup-blue-green.sh first." >&2
      exit 1
    fi
  done
}

read_active_slot() {
  if [ -f "$ACTIVE_FILE" ]; then
    tr -d '[:space:]' < "$ACTIVE_FILE"
  else
    echo "blue"
  fi
}

slot_port() {
  case "$1" in
    blue) echo "$BLUE_PORT" ;;
    green) echo "$GREEN_PORT" ;;
    *) echo "Unknown slot: $1" >&2; exit 1 ;;
  esac
}

slot_project() {
  case "$1" in
    blue) echo "$BLUE_PROJECT" ;;
    green) echo "$GREEN_PROJECT" ;;
    *) echo "Unknown slot: $1" >&2; exit 1 ;;
  esac
}

inactive_slot() {
  if [ "$1" = "blue" ]; then echo "green"; else echo "blue"; fi
}

ensure_data_stack() {
  docker rm -f hotelbooking-pgadmin 2>/dev/null || true
  "${DATA_COMPOSE[@]}" up -d postgres redis
  "${DATA_COMPOSE[@]}" up -d pgadmin 2>/dev/null || log "pgAdmin not started (port 5050 may be in use)"
}

write_router_config() {
  local upstream="$1"
  sed \
    -e "s|ACTIVE_UPSTREAM|${upstream}|g" \
    -e "s|PUBLIC_PORT|${PUBLIC_PORT}|g" \
    "$ROUTER_TEMPLATE" > "$ROUTER_CONF"
}

install_router() {
  if ! command -v nginx >/dev/null 2>&1; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -y
    apt-get install -y nginx
  fi
mkdir -p /etc/nginx/sites-enabled
rm -f /etc/nginx/sites-enabled/default
ln -sf "$ROUTER_CONF" "$ROUTER_LINK"
  nginx -t
  systemctl enable nginx
  systemctl reload nginx || systemctl restart nginx
}

switch_traffic() {
  local port="$1"
  write_router_config "127.0.0.1:${port}"
  nginx -t
  systemctl reload nginx
}

wait_for_health() {
  local port="$1"
  local tries="${2:-40}"
  log "Waiting for health on 127.0.0.1:${port}/api/health ..."
  for _ in $(seq 1 "$tries"); do
    if curl -fsS "http://127.0.0.1:${port}/api/health" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  return 1
}

compose_app() {
  local project="$1"
  shift
  docker compose -p "$project" -f "$APP_COMPOSE_FILE" --env-file .env.production "$@"
}

wait_for_api_healthy() {
  local project="$1"
  local tries="${2:-60}"
  log "Waiting for API container health (${project})..."
  for _ in $(seq 1 "$tries"); do
    local status
    status="$(compose_app "$project" ps api --format '{{.Health}}' 2>/dev/null | head -1 || true)"
    if [ "$status" = "healthy" ]; then
      return 0
    fi
    sleep 2
  done
  return 1
}

deploy_slot() {
  local slot="$1"
  local port
  local project
  local workers="${2:-false}"
  port="$(slot_port "$slot")"
  project="$(slot_project "$slot")"

  log "Deploying ${slot} on 127.0.0.1:${port} (workers=${workers})"
  if [ -f .env.images ]; then
  set -a
  # shellcheck disable=SC1091
  source .env.images
  set +a
  fi

  if [ -n "${GHCR_TOKEN:-}" ]; then
    echo "${GHCR_TOKEN}" | docker login ghcr.io -u "${GHCR_USER:-github}" --password-stdin
  fi

  if [ "${PULL_IMAGES:-false}" = "true" ]; then
    compose_app "$project" pull api web
    APP_PORT="$port" RUN_WORKERS="$workers" compose_app "$project" up -d --no-deps --remove-orphans --no-build api
  else
    APP_PORT="$port" RUN_WORKERS="$workers" compose_app "$project" up -d --no-deps --remove-orphans --build api
  fi

  if ! wait_for_api_healthy "$project"; then
    log "API failed health check for ${slot}:"
    compose_app "$project" logs --tail 80 api || true
    return 1
  fi

  APP_PORT="$port" compose_app "$project" up -d --no-build web
}

stop_slot() {
  local slot="$1"
  local project
  project="$(slot_project "$slot")"
  log "Stopping ${slot} (${project})"
  compose_app "$project" down --remove-orphans || true
}

cmd_deploy() {
  require_files
  ensure_data_stack

  if [ -d .git ]; then
    git fetch origin
    git checkout "${DEPLOY_BRANCH:-main}"
    git reset --hard "origin/${DEPLOY_BRANCH:-main}"
  fi

  local active inactive active_port inactive_port
  active="$(read_active_slot)"
  inactive="$(inactive_slot "$active")"
  active_port="$(slot_port "$active")"
  inactive_port="$(slot_port "$inactive")"

  log "Active slot: ${active} (:${active_port}) → deploying to ${inactive} (:${inactive_port})"

  if ! deploy_slot "$inactive" "false"; then
    log "Deploy to ${inactive} failed."
    stop_slot "$inactive"
    exit 1
  fi

  if ! wait_for_health "$inactive_port"; then
    log "Web health check failed on ${inactive}."
    stop_slot "$inactive"
    exit 1
  fi

  install_router
  switch_traffic "$inactive_port"
  echo "$inactive" > "$ACTIVE_FILE"

  log "Traffic switched to ${inactive} on public port ${PUBLIC_PORT}"

  APP_PORT="$inactive_port" RUN_WORKERS=true compose_app "$(slot_project "$inactive")" up -d --no-build api
  APP_PORT="$active_port" RUN_WORKERS=false compose_app "$(slot_project "$active")" up -d --no-build api 2>/dev/null || true

  log "Previous slot ${active} left running for instant rollback"
  docker image prune -f
  log "Blue-green deploy complete. Live slot: ${inactive}"
  curl -fsS "http://127.0.0.1:${PUBLIC_PORT}/api/health" | head -c 200 || true
  echo
}

cmd_rollback() {
  require_files
  local active inactive active_port inactive_port
  active="$(read_active_slot)"
  inactive="$(inactive_slot "$active")"
  active_port="$(slot_port "$active")"
  inactive_port="$(slot_port "$inactive")"

  if ! compose_app "$(slot_project "$inactive")" ps -q web >/dev/null 2>&1; then
    echo "Cannot rollback — previous slot ${inactive} is not running." >&2
    exit 1
  fi

  if ! wait_for_health "$inactive_port" 10; then
    echo "Previous slot ${inactive} is not healthy." >&2
    exit 1
  fi

  switch_traffic "$inactive_port"
  echo "$inactive" > "$ACTIVE_FILE"
  APP_PORT="$inactive_port" RUN_WORKERS=true compose_app "$(slot_project "$inactive")" up -d --no-build api
  APP_PORT="$active_port" RUN_WORKERS=false compose_app "$(slot_project "$active")" up -d --no-build api 2>/dev/null || true
  log "Rolled back to ${inactive} (:${inactive_port})"
}

cmd_status() {
  local active
  active="$(read_active_slot)"
  echo "Active slot: ${active} (port $(slot_port "$active"))"
  echo "Public URL: http://$(curl -fsS https://ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}'):${PUBLIC_PORT}"
  echo
  echo "=== Blue (${BLUE_PROJECT}) ==="
  compose_app "$BLUE_PROJECT" ps || true
  echo
  echo "=== Green (${GREEN_PROJECT}) ==="
  compose_app "$GREEN_PROJECT" ps || true
  echo
  echo "=== Data (hotelbooking-data) ==="
  "${DATA_COMPOSE[@]}" ps || true
}

case "${1:-deploy}" in
  deploy) cmd_deploy ;;
  rollback) cmd_rollback ;;
  status) cmd_status ;;
  *)
    echo "Usage: $0 {deploy|rollback|status}" >&2
    exit 1
    ;;
esac
