# Echo

[![CI](https://github.com/Bright-04/Echo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Bright-04/Echo/actions/workflows/ci.yml)

A Discord-style chat app, and the release gate that decides whether a change to it is safe to ship.

The app has servers, channels, invites, roles, live messages, attachments, presence, typing indicators
and experimental peer-to-peer calls. The gate tests all changes against the real, running app.

- **API:** NestJS 10, Prisma 5, PostgreSQL, Socket.IO
- **Web:** Next.js 15, React 18, Tailwind CSS
- **Tests:** Jest, Vitest, Playwright, Locust, GitHub Actions

## Release gate

Every push and pull request to `main` and `develop` runs these jobs. **Release gate** passes only if
all of them do.

| Job                       | What it stops                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, format, typecheck   | Style and type errors, and `console.log`, which once leaked tokens                                                                    |
| Backend tests             | Wrong permissions: every route that needs sign-in is called as six kinds of user, and a route missing from the matrix fails the build |
| Frontend tests            | Broken message loading, and credentials in browser logs                                                                               |
| End-to-end and load tests | Broken sign-up, chat, private channels, history, calls and kicks in a real browser; errors, or a p95 over 300 ms, under load          |

### Does it catch bugs?

Three faults were planted in the running API. Each one failed the gate:

| Planted fault                                   | Caught by                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| Message paging removed                          | Load test: p95 for the newest messages went from 33 ms to 3,500 ms |
| A kick tells the user but leaves them connected | End-to-end: the kicked user still received messages                |
| Private channels open to the whole server       | End-to-end: an uninvited user got in                               |

Testing Echo this way also turned up real bugs, now fixed. Kicked users kept receiving messages, call
signals could be sent to any user, the API logged part of its signing secret, and a Windows clone
could not start the app.

## How access works

- One [`AccessService`](backend/src/common/access/access.service.ts) decides who may do what, for both
  REST and WebSocket.
- Access is checked again when it can be lost. A kick, or a channel turning private, removes open
  connections and ends the user's part in a call. See
  [`EvictionService`](backend/src/realtime/eviction.service.ts).
- Admins have no automatic access to private channels.

## Run with Docker Compose

Requires Docker with Compose v2.

```bash
docker compose up --build
```

Open http://localhost:3000. The API is at http://localhost:4000 and its health check at http://localhost:4000/health.

Demo accounts are seeded on first start (`SEED_DEMO=true` is the default in `docker-compose.yml`):

| Username | Password        |
| -------- | --------------- |
| `alice`  | `demo-password` |
| `bob`    | `demo-password` |

This stack runs on development defaults (including the secrets and passwords above); do not expose
it beyond localhost.

Copy `.env.example` to `.env` to override the Postgres port or the shared secrets; the api and web
container ports (4000 and 3000) are fixed in `docker-compose.yml`.

## Local development

Requires Node 22 and a PostgreSQL database. The easiest database is the Compose one:

```bash
docker compose up db
npm ci
cp backend/.env.example backend/.env      # then set DATABASE_URL and NEXTAUTH_SECRET
cp frontend/.env.example frontend/.env.local
npm run prisma:migrate:deploy --workspace backend
npm run dev
```

`npm run dev` starts the API on port 4000 and the web app on port 3000.

`NEXTAUTH_SECRET` must be set to the same value in `backend/.env` and `frontend/.env.local`; a
mismatch lets sign-in appear to succeed but then every API call fails with 401.

## Quality checks

```bash
npm run lint          # ESLint across all workspaces
npm run format:check  # Prettier
npm run typecheck     # TypeScript in every workspace
npm test              # backend Jest suites (need DATABASE_URL) and frontend Vitest
```

The end-to-end and load tests run against the Compose stack. The load test adds 20,000 messages to the
demo database.

```bash
docker compose up -d --build --wait
npx playwright install chromium
npm run test:e2e

pip install -r load/requirements.txt
docker compose exec -T db psql -U echo -d echo < load/seed.sql
locust -f load/locustfile.py --headless --only-summary -H http://localhost:4000 -u 20 -r 10 -t 30s
```

## Known limits

- Uploaded files are served without a sign-in check to anyone who has the link.
- Calls use STUN only, so they can fail on strict networks.
- Live state is kept in memory, so the API runs as a single instance.
- Closing a call's tab while another Echo tab is open leaves you listed in the call.

The original [design document](docs/superpowers/specs/2026-09-10-echo-rebuild-design.md) describes the
wider plan. Not all of it is built.

## License

MIT. See [LICENSE](LICENSE).
