#!/bin/bash
set -euo pipefail

# Local dev stack: docker compose up with hot reload.
# Copy apps/.env.api.example → apps/.env.api.dev (and worker) before first run.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [[ -f .env ]]; then
  set -a
  # shellcheck source=/dev/null
  source .env
  set +a
fi

COMPOSE=(docker compose -f docker-compose.dev.yml -f docker-compose.common.yml)

"${COMPOSE[@]}" down --remove-orphans

docker volume rm "${COMPOSE_PROJECT_NAME}_web_next_cache" 2>/dev/null || true

NETWORK_NAME="${APP_NETWORK_NAME}"
docker network remove "$NETWORK_NAME" 2>/dev/null || true
docker network create "$NETWORK_NAME"

"${COMPOSE[@]}" up --build
