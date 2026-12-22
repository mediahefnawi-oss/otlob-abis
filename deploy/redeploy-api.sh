#!/usr/bin/env bash
# Rebuild the API and put it live.
#
# Recreating the api container gives it a new address inside the Docker network, and Caddy keeps
# pointing at the old one until Caddy itself is restarted — on 2026-12-23 that showed up as two
# minutes of 503 "no upstreams available" right after a deploy. Both steps belong together, so this
# script always does them in this order, keeps the previous image for a one-command rollback, and
# finishes by proving the API answers through Caddy.
set -euo pipefail
cd "$(dirname "$0")/.."
COMPOSE=(docker compose --env-file .env -f deploy/docker-compose.vps.yml)

echo "== 1/4 build (no downtime yet)"
"${COMPOSE[@]}" build api

echo "== 2/4 keep the running image for rollback"
docker tag otlob-api:latest "otlob-api:before-$(date +%Y%m%d-%H%M)" || true

echo "== 3/4 put the new API live, then restart Caddy so it finds it"
"${COMPOSE[@]}" up -d --no-deps api
sleep 5
"${COMPOSE[@]}" restart caddy
sleep 4

echo "== 4/4 health through Caddy"
for i in 1 2 3 4 5; do
  if curl -fsS -m 10 https://api.otlobabis.com/api/health; then echo; echo "API is up."; exit 0; fi
  echo "attempt $i failed, retrying"; sleep 3
done
echo "API did NOT answer after the deploy. Roll back with:" >&2
echo "  docker tag otlob-api:before-<stamp> otlob-api:latest && docker compose --env-file .env -f deploy/docker-compose.vps.yml up -d --no-deps api && docker compose --env-file .env -f deploy/docker-compose.vps.yml restart caddy" >&2
exit 1
