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
| Test history service      | Accepting forged results, wrong flaky-test counts, and a broken dashboard                                                             |

### Does it catch bugs?

[`seeded-bugs/`](seeded-bugs) holds 17 realistic bugs, one patch each. A
[separate workflow](https://github.com/Bright-04/Echo/actions/workflows/seeded-bugs.yml) plants each one
in its own copy of the app, runs the gate's checks against it, and fails if any bug gets through. It
runs weekly and whenever the bugs change.

The whole list was committed before the gate ran against it. Two bugs, the kick and the whole history,
are close to faults already tried by hand. **The first run caught 12 of 17.** Each miss then got a
test, and **the gate now catches 17 of 17**.

| Bug                                               | First run  | Caught by           |
| ------------------------------------------------- | ---------- | ------------------- |
| Private channels are listed for the whole server  | Caught     | Backend, end-to-end |
| A kicked member keeps receiving messages          | Caught     | Backend, end-to-end |
| An admin can kick another admin                   | Caught     | Backend             |
| An invite works one time more than its limit      | Caught     | Backend             |
| Older pages skip messages sent at the same moment | Caught     | Backend             |
| Opening a channel reads its whole history         | Caught     | Load                |
| The index behind the message list is gone         | **Missed** | Backend, new test   |
| A deleted message stays on screen for others      | **Missed** | Backend, new test   |
| The 15-minute edit window lasts under a second    | **Missed** | Backend, new test   |
| A typing notice lingers after a disconnect        | **Missed** | Backend, new test   |
| Closing one of two tabs shows the user as offline | Caught     | Backend             |
| Call signals reach people outside the call        | Caught     | Backend             |
| Request logs contain emails and invite codes      | Caught     | Backend             |
| The member list includes password hashes          | **Missed** | Backend, new test   |
| A live message is shown twice                     | Caught     | Frontend            |
| An open channel gets no live messages             | Caught     | End-to-end          |
| A call never connects                             | Caught     | End-to-end          |

Testing Echo this way also turned up real bugs, now fixed. Kicked users kept receiving messages, call
signals could be sent to any user, the API logged part of its signing secret, and a Windows clone
could not start the app.

## Test history

**[Open the dashboard](https://echo-tests.localsync-worker.workers.dev)**

[`test-history/`](test-history) is a small service that keeps the results of every CI run and shows
them on a dashboard: flaky tests, slowest tests, and the load test's response time over time. It is a
Cloudflare Worker with a D1 database, and it fits the free plan.

- **No upload password.** GitHub signs a short-lived token for each run. The Worker accepts only tokens
  from this repository, and takes the commit, branch and run from the token, not from the request.
- **Flaky means proven flaky.** A test counts only if the same commit both passed and failed it. CI runs
  `main` again every night to give it the chance.
- **A visit reads one row.** The summary is worked out when a run is stored, and a test fails if storing
  one costs more than 1% of the free plan's daily quota.
- **It cannot block a merge.** Saving the history is not part of the release gate.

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

To work on the test history service, which has its own dependencies:

```bash
cd test-history
npm ci
npm run typecheck   # also generates the Worker's types
npm test
npm run dev         # http://localhost:8787, with a local database
```

To plant one seeded bug and run a check against it (this uses its own Compose project and deletes it
afterwards):

```bash
node seeded-bugs/run.mjs call-never-connects e2e
```

## Known limits

- Uploaded files are served without a sign-in check to anyone who has the link.
- Calls use STUN only, so they can fail on strict networks.
- Live state is kept in memory, so the API runs as a single instance.
- Messages sent while your connection is down do not appear until you reload the channel.
- Closing a call's tab while another Echo tab is open leaves you listed in the call.

The original [design document](docs/superpowers/specs/2026-09-10-echo-rebuild-design.md) describes the
wider plan. Not all of it is built.

## License

MIT. See [LICENSE](LICENSE).
