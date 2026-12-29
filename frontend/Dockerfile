# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache libc6-compat

FROM base AS deps
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace frontend --ignore-scripts

FROM deps AS build
# Public variables are inlined into the client bundle at build time.
ARG NEXT_PUBLIC_BACKEND_URL=http://localhost:4000
ENV NEXT_PUBLIC_BACKEND_URL=$NEXT_PUBLIC_BACKEND_URL
# NextAuth evaluates its options while `next build` collects route data. These
# placeholders exist only so the build can complete; real values arrive at
# runtime from Compose. Slice 2 removes NextAuth and these lines.
ENV NEXTAUTH_SECRET=build-time-placeholder-not-used-at-runtime
ENV NEXTAUTH_URL=http://localhost:3000
COPY frontend/ frontend/
RUN npm run build --workspace frontend

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S echo && adduser -S echo -G echo
COPY --from=build --chown=echo:echo /app/frontend/.next/standalone ./
COPY --from=build --chown=echo:echo /app/frontend/.next/static ./frontend/.next/static
COPY --from=build --chown=echo:echo /app/frontend/public ./frontend/public
USER echo
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -q --spider http://127.0.0.1:3000/ || exit 1
CMD ["node", "frontend/server.js"]
