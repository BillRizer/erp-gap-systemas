#!/usr/bin/env bash
set -Eeuo pipefail
exec 9>/opt/gap-erp/shared/deploy.lock
flock -n 9 || { echo 'Deploy already running'; exit 1; }
cd /opt/gap-erp/current
before=$(git rev-parse HEAD)
git fetch origin main
git merge --ff-only origin/main
if [ "$before" != "$(git rev-parse HEAD)" ]; then
  # The invoked script may have changed when the checkout was updated.
  exec /bin/bash "$0" "$@"
fi
docker network inspect gap-erp-front >/dev/null 2>&1 || docker network create --driver overlay --attachable gap-erp-front
docker compose -f deploy/production/compose.yml config --quiet
docker compose -f deploy/production/compose.yml build
docker compose -f deploy/production/compose.yml up -d --remove-orphans
ready=false
for attempt in $(seq 1 60); do
  if docker compose -f deploy/production/compose.yml exec -T api node -e "require('http').get('http://127.0.0.1:3001/', r => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))" >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 3
done
if [ "$ready" != true ]; then
  docker compose -f deploy/production/compose.yml logs --tail=50 api
  exit 1
fi
worker_id=$(docker compose -f deploy/production/compose.yml ps -q worker)
test "$(docker inspect -f '{{.State.Running}}' "$worker_id")" = true
export GATEWAY_CONFIG_NAME="gap_erp_gateway_$(sha256sum deploy/production/nginx.conf | cut -c1-16)"
docker stack deploy --detach=false -c deploy/production/gateway.yml gap-erp-gateway
docker compose -f deploy/production/compose.yml ps
