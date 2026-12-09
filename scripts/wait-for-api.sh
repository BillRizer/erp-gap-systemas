#!/usr/bin/env bash
# Aguarda a API local responder em http://localhost:3001/
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

for env_path in "$ROOT_DIR/apps/.env.api.dev" "$ROOT_DIR/.env.api.dev"; do
  if [[ -f "$env_path" ]]; then
    set -a
    # shellcheck source=/dev/null
    source "$env_path" 2>/dev/null || true
    set +a
    break
  fi
done

API_URL="${API_HEALTH_URL:-http://localhost:3001/}"
TIMEOUT_SECONDS="${API_WAIT_TIMEOUT:-60}"
INTERVAL_SECONDS=2

echo "Aguardando API em ${API_URL} (timeout ${TIMEOUT_SECONDS}s)..."

elapsed=0
while [[ "$elapsed" -lt "$TIMEOUT_SECONDS" ]]; do
  status_code="$(curl -s -o /dev/null -w '%{http_code}' "$API_URL" || true)"
  if [[ "$status_code" == "200" ]]; then
    echo "API pronta (HTTP 200)."
    exit 0
  fi
  sleep "$INTERVAL_SECONDS"
  elapsed=$((elapsed + INTERVAL_SECONDS))
done

echo "Erro: API não respondeu com HTTP 200 em ${TIMEOUT_SECONDS}s (último código: ${status_code:-n/a})."
echo "Verifique os logs: docker compose -f docker-compose.dev.yml -f docker-compose.common.yml logs api"
exit 1
