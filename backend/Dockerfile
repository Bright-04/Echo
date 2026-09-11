# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false
# Prisma engines on Debian need OpenSSL 3.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Full install for building (includes dev dependencies for tsc).
FROM base AS deps
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace backend --ignore-scripts

FROM deps AS build
COPY backend/ backend/
RUN npm run build --workspace backend

# Runtime dependencies only. Scripts are skipped; the generated Prisma client
# is copied from the build stage instead of regenerated here.
FROM base AS prod-deps
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace backend --omit=dev --ignore-scripts \
 && mkdir -p backend/node_modules

FROM base AS runner
ENV NODE_ENV=production PORT=4000
RUN groupadd --system echo && useradd --system --gid echo --home /app echo
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/backend/node_modules ./backend/node_modules
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/backend/dist ./backend/dist
COPY package.json ./
COPY backend/package.json ./backend/
COPY backend/prisma ./backend/prisma
COPY backend/docker-entrypoint.sh ./backend/docker-entrypoint.sh
RUN mkdir -p /app/backend/uploads && chown -R echo:echo /app
USER echo
WORKDIR /app/backend
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=5 \
  CMD node -e "require('http').get('http://localhost:4000/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
