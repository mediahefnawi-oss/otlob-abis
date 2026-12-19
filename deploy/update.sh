#!/usr/bin/env bash
# Pull the latest code from GitHub and restart the API (data is kept). Run:  /opt/otlob/deploy/update.sh
set -euo pipefail
cd /opt/otlob
/opt/otlob/deploy/backup.sh || true
git pull --ff-only
# Rebuild the API only, then restart Caddy: a recreated api container gets a new internal IP and Caddy keeps the old
# one, so the public API answers 502/503 until Caddy is restarted. This order avoids that minute of downtime.
docker compose --env-file .env -f deploy/docker-compose.vps.yml up -d --build api
docker compose --env-file .env -f deploy/docker-compose.vps.yml restart caddy
for i in $(seq 1 40); do
  docker compose --env-file .env -f deploy/docker-compose.vps.yml exec -T api wget -qO- http://127.0.0.1:4000/api/health 2>/dev/null | grep -q '"ok":true' && { echo "updated and healthy"; exit 0; }
  sleep 3
done
echo "API is not healthy after the update"; exit 1
