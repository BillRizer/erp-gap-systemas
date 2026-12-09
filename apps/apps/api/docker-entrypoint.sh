#!/bin/sh
set -e

POSTGRES_HOST="${POSTGRES_HOST:-localhost}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"

echo "Waiting for Postgres at ${POSTGRES_HOST}:${POSTGRES_PORT}..."
until pg_isready -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "${POSTGRES_USER:-app_user}"; do
  sleep 1
done
echo "Postgres is ready."

if [ "$NODE_ENV" = "production" ] || [ "$NODE_ENV" = "prod" ]; then
  echo "Running PRODUCTION migrations..."
  node apps/api/dist/scripts/run-migrations.js
  echo "Running seeds (idempotent dev user)..."
  node apps/api/dist/scripts/seed-admin.js || true
else
  echo "Building shared workspace packages..."
  pnpm --filter @repo/domain --filter @repo/shared build
  echo "Running DEVELOPMENT migrations..."
  pnpm --filter api migrate
  echo "Running seeds (idempotent dev user)..."
  pnpm --filter api seed || true
fi

exec "$@"
