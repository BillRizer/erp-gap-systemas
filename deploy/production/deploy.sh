#!/usr/bin/env bash
set -Eeuo pipefail
exec 9>/opt/gap-erp/shared/deploy.lock
flock -n 9 || { echo 'Deploy already running'; exit 1; }
cd /opt/gap-erp/current
git fetch origin main
git merge --ff-only origin/main
docker network inspect gap-erp-front >/dev/null 2>&1 || docker network create --driver overlay --attachable gap-erp-front
docker compose -f deploy/production/compose.yml config --quiet
docker compose -f deploy/production/compose.yml build
docker compose -f deploy/production/compose.yml up -d --remove-orphans
export GATEWAY_CONFIG_NAME="gap_erp_gateway_$(sha256sum deploy/production/nginx.conf | cut -c1-16)"
docker stack deploy --detach=false -c deploy/production/gateway.yml gap-erp-gateway
docker compose -f deploy/production/compose.yml ps
