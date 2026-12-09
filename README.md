# Monorepo Boilerplate (Turborepo)

Generic full-stack starter: **NestJS API**, **BullMQ worker**, **Next.js web**, **PostgreSQL**, **Redis**, with JWT auth and RBAC.

Replace `{{APP_NAME}}` in the web app and set domains in `.env` before shipping.

## Structure

```
apps/
  apps/
    api/      NestJS — auth, authorization, example CRUD module
    worker/   BullMQ — example queue processor
    web/      Next.js — shadcn/ui + example pages
  packages/
    domain/   Shared types and repository ports
    shared/   Queue constants and cross-app utilities
    eslint-config, jest-config, typescript-config
docker-compose.common.yml   Postgres + Redis
docker-compose.dev.yml      Dev stack
docker-compose.prod.yml     Production stack
```

## Quick start

1. Install [pnpm](https://pnpm.io/) 9+ and Docker.
2. Copy env files:
   ```bash
   cp .env.example .env
   cp apps/.env.api.example apps/.env.api.dev
   cp apps/.env.worker.example apps/.env.worker.dev
   cp apps/apps/web/.env.example apps/apps/web/.env.local
   ```
3. Start the stack (`setup.sh` reads `.env` and creates the Docker network):
   ```bash
   ./setup.sh
   ```
4. Run API migrations (from `apps`):
   ```bash
   cd apps && pnpm --filter api migrate:dev
   # or after build: pnpm --filter api migrate
   ```

- Web: http://localhost:3000  
- API: http://localhost:3001  

## Local development (without Docker)

```bash
cd apps
pnpm install
pnpm dev
```

Ensure Postgres and Redis match `apps/.env.api.dev`.

## API testing with Bruno

The versioned Bruno collection is in `bruno/boilerplate-api`. Open that folder in Bruno, select the `Local` environment, and run `Health — API` to verify the API before testing authentication or the example CRUD.

The collection can also run in CI with the Bruno CLI:

```bash
npm install -g @usebruno/cli
cd bruno/boilerplate-api && bru run --env Local --tags smoke
```

See [bruno/boilerplate-api/README.md](bruno/boilerplate-api/README.md) for the complete workflow.

## Adding features

| Layer | Pattern |
|-------|---------|
| API | New Nest module under `apps/api/src/<feature>/` |
| Worker | Register a BullMQ queue in `packages/shared`, add processor under `apps/worker/src/` |
| Web | Route under `apps/web/app/`, call API via `lib/api/client.ts` |
| Domain | Types/ports in `packages/domain` |

See `apps/api/src/example/` and `apps/worker/src/example/` for minimal references.

## Production

1. Copy `.env.example` → `.env` and set `WEB_DOMAIN`, `API_DOMAIN`, Postgres/Redis secrets for production.
2. Copy `apps/.env.api.example` → `apps/.env.api.prod` (and worker) with real secrets (match Postgres/Redis from root `.env`).
3. `./test-prod-build.sh` to build and run prod compose locally.

## License

UNLICENSED — adjust for your project.
