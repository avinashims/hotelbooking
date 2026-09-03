#!/usr/bin/env bash
set -euo pipefail

# Quick diagnostics on the server: bash deploy/diagnose.sh

cd /opt/hotelbooking

echo "=== Ports ==="
ss -lntp | grep -E ':9000|:9001|:9002|:5050' || true

echo
echo "=== Data stack ==="
docker compose -p hotelbooking-data -f docker-compose.data.yml --env-file .env.production ps 2>/dev/null || true

echo
echo "=== Blue stack ==="
docker compose -p hotelbooking-blue -f docker-compose.app.yml --env-file .env.production ps 2>/dev/null || true

echo
echo "=== Blue API logs (last 40 lines) ==="
docker compose -p hotelbooking-blue -f docker-compose.app.yml --env-file .env.production logs --tail 40 api 2>/dev/null || true

echo
echo "=== Can API reach postgres? ==="
docker compose -p hotelbooking-blue -f docker-compose.app.yml --env-file .env.production exec -T api \
  node -e "const dns=require('dns'); dns.lookup('postgres',(e,a)=>console.log(e||a))" 2>/dev/null || echo "API container not running"

echo
echo "=== .env.production DB vars (no secrets shown) ==="
grep -E '^POSTGRES_|^DATABASE_URL' .env.production | sed 's/PASSWORD=.*/PASSWORD=***/' || true
