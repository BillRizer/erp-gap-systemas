#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [[ -f .env ]]; then
  set -a
  # shellcheck source=/dev/null
  source .env
  set +a
fi

NETWORK_NAME="${APP_NETWORK_NAME}"

echo "> Ensuring network $NETWORK_NAME exists..."
docker network inspect "$NETWORK_NAME" >/dev/null 2>&1 || docker network create "$NETWORK_NAME"

echo "> Stopping and removing existing containers..."
docker compose -f docker-compose.prod.yml -f docker-compose.common.yml down --remove-orphans

echo "> Building production images..."
docker compose -f docker-compose.prod.yml -f docker-compose.common.yml build

echo "> Starting containers..."
docker compose -f docker-compose.prod.yml -f docker-compose.common.yml up -d

echo "> Status:"
docker compose -f docker-compose.prod.yml -f docker-compose.common.yml ps
