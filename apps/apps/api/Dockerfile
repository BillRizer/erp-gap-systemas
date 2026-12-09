FROM node:22-alpine AS base

FROM base AS builder
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

RUN for i in 1 2 3 4 5; do apk update && apk add --no-cache libc6-compat && exit 0; echo "apk retry $i"; sleep 15; done; exit 1

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
RUN pnpm add -g turbo
RUN pnpm config set network-timeout 600000 && \
    pnpm config set registry https://registry.npmjs.org

COPY . .
RUN turbo prune api --docker

# Add lockfile and package.json's of isolated subworkspace
FROM base AS installer
RUN for i in 1 2 3 4 5; do apk update && apk add --no-cache libc6-compat && exit 0; echo "apk retry $i"; sleep 15; done; exit 1
WORKDIR /app

# First install dependencies (as they change less often)
COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./
COPY --from=builder /app/out/pnpm-workspace.yaml ./


    
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate && pnpm install 

# Build the project and its dependencies
COPY --from=builder /app/out/full/ .

# Uncomment and use build args to enable remote caching
# ARG TURBO_TEAM
# ENV TURBO_TEAM=$TURBO_TEAM

# ARG TURBO_TOKEN
# ENV TURBO_TOKEN=$TURBO_TOKEN

RUN pnpm turbo build

FROM base AS runner
WORKDIR /app

# Postgres client para o entrypoint aguardar o banco
RUN for i in 1 2 3 4 5; do apk update && apk add --no-cache postgresql-client && exit 0; echo "apk retry $i"; sleep 15; done; exit 1

COPY --from=installer /app .

# Env file para o ConfigModule carregar no startup
COPY --from=builder /app/.env.api.prod /app/.env

# Entrypoint: espera Postgres, executa migrations e seeds, depois inicia a API
COPY apps/api/docker-entrypoint.sh /app/apps/api/docker-entrypoint.sh
RUN chmod +x /app/apps/api/docker-entrypoint.sh

# Don't run production as root (após entrypoint para chmod)
RUN addgroup --system --gid 1001 expressjs
RUN adduser --system --uid 1001 expressjs
USER expressjs

ENTRYPOINT ["/app/apps/api/docker-entrypoint.sh"]
CMD ["node", "apps/api/dist/main.js"]