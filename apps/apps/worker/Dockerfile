FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

FROM base AS builder
RUN apk update
RUN apk add --no-cache libc6-compat python3 make g++
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate && pnpm add -g turbo
COPY . .
RUN turbo prune worker --docker

FROM base AS installer
RUN apk update
RUN apk add --no-cache libc6-compat python3 make g++
WORKDIR /app

COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./
COPY --from=builder /app/out/pnpm-workspace.yaml ./
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate && pnpm install

COPY --from=builder /app/out/full/ .

RUN pnpm turbo build --filter=worker

FROM base AS runner
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nodejs
COPY --from=installer /app .
RUN chmod -R a+rX /app
USER nodejs

CMD node apps/worker/dist/main.js
