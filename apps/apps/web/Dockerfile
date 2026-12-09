# syntax=docker/dockerfile:1.6

# ============================================================================
# Stage 1: Dependencies
# ============================================================================
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

WORKDIR /app

# Enable corepack for pnpm

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

# ============================================================================
# Stage 2: Builder - Install dependencies and build
# ============================================================================
FROM base AS builder
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

# Install build dependencies for native modules (puppeteer, sharp, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g turbo

RUN pnpm config set network-timeout 600000 && \
    pnpm config set registry https://registry.npmjs.org

# Copy workspace configuration files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./

# Copy package.json files for dependency resolution
COPY apps/web/package.json ./apps/web/package.json
COPY packages ./packages

# Skip Puppeteer Chromium download in builder (runner uses system Chromium)
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    NODE_OPTIONS="--dns-result-order=ipv4first"

# Install dependencies with cache mount
# Using Debian speeds up compilation of native modules like puppeteer and sharp
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install

# Copy source code
COPY apps/web ./apps/web

# Set build-time environment variables
ARG NODE_ENV=production
ENV NODE_ENV=$NODE_ENV
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1


# Build the application
RUN pnpm turbo build --filter=web...

# ============================================================================
# Stage 3: Runner - Production image with minimal dependencies
# ============================================================================
FROM base AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV NODE_OPTIONS="--dns-result-order=ipv4first"

# Install Chromium and fonts for Puppeteer (needed for PDF generation)
# Using Debian packages for better compatibility
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    chromium-sandbox \
    fonts-liberation \
    fonts-noto-cjk \
    fonts-noto-color-emoji \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user for security
RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 nextjs

# Configure Chromium to run without sandbox (needed when running as non-root)
# This is safe in containerized environments
ENV PUPPETEER_ARGS="--no-sandbox --disable-setuid-sandbox"

# Create dirs Chromium may touch (Crashpad/config/cache) and /tmp user-data
ENV HOME=/home/nextjs \
    XDG_CONFIG_HOME=/home/nextjs/.config \
    XDG_CACHE_HOME=/home/nextjs/.cache
RUN mkdir -p /home/nextjs/.config/chromium/Crashpad \
    /home/nextjs/.cache \
    /tmp/chrome-user-data \
 && chown -R nextjs:nextjs /home/nextjs /tmp/chrome-user-data


# Copy standalone output from builder
# Next.js standalone output includes only the necessary files
# The standalone output maintains the monorepo structure, so we copy the entire standalone directory
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

# Switch to non-root user
USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Start the Next.js server
# The standalone output creates server.js in the root of the standalone directory
# In monorepo structure, it should be at apps/web/server.js
CMD ["node", "apps/web/server.js"]
