# Echo

Echo is a Discord-style chat application: servers, channels, invites, roles, realtime messages, file attachments, presence, typing indicators, and an experimental peer-to-peer voice and video mode.

- API: NestJS 10, Prisma 5, PostgreSQL, Socket.IO
- Web: Next.js 15, React 18, Tailwind CSS
- Monorepo: npm workspaces (`backend`, `frontend`, `shared`)

## Status

The project is being restructured for security, testability, and honest documentation. The design and the order of work are in [docs/superpowers/specs/2026-09-10-echo-rebuild-design.md](docs/superpowers/specs/2026-09-10-echo-rebuild-design.md). This README is interim and will be rewritten when that work completes.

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

This stack runs on development defaults (including the secrets and passwords above) and ships
debug endpoints; do not expose it beyond localhost.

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

CI runs lint, the format check, typecheck, the backend test suite against PostgreSQL, and a Docker
image build on every push and pull request to `main` and `develop`.

## License

MIT. See [LICENSE](LICENSE).
