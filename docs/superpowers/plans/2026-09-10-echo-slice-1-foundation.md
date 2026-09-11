# Echo Slice 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Purge the leaked files from git history, delete dead code and build artifacts, move tooling to Node 22 and ESLint 9 under one lockfile, add a root Docker Compose runtime built from multi-stage images, and replace the never-failing CI with jobs that fail, while the existing app still starts and signs in.

**Architecture:** This slice changes no application behaviour. It rewrites history once with `git filter-repo`, removes the slice 1 group of files from spec section 9, consolidates the three workspace manifests under the root lockfile, replaces the ESLint 8 legacy config with a flat config, replaces the dev-server Compose setup under `infra/` with a root Compose file that builds production images, and replaces CI with three jobs: lint plus typecheck, backend tests against a Postgres service, and image builds. Auth, schema, API, and frontend structure stay as they are until slice 2.

**Tech Stack:** Node 22, npm workspaces, ESLint 9 flat config with typescript-eslint, Prettier 3, husky 9, lint-staged, commitlint, Docker Compose, Postgres 16, GitHub Actions, git-filter-repo.

**Spec:** `docs/superpowers/specs/2026-09-10-echo-rebuild-design.md`, sections 3, 5.1, 5.2, 7, 9 (slice 1 group), and 10 (row 1).

## Global Constraints

- Node `>=22` declared in every `package.json` `engines` field and in `.nvmrc` as `22`.
- One lockfile: the root `package-lock.json`. `frontend/package-lock.json` is deleted and must not come back.
- Dependency majors stay: NestJS 10, Prisma 5, Next 15, React 18. Only tooling moves: ESLint 8 to 9.
- Conventional commits. Every commit message ends with the line `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- Never bypass hooks. `--no-verify` is forbidden. Root dev tooling must be installed so lint-staged and commitlint run.
- The executor never runs `git push`. Bright's rules and the organisation policy allow pushes only to `gitlab.com/shopback`; this repository's origin is GitHub. Every push is a **MANUAL (Bright)** step with the exact command written out.
- No absolute machine paths in committed files. Environment variable names only, never real values, in committed files. Demo credentials in the seed are public demo values, not secrets.
- This machine has no Docker runtime and no local Postgres. Steps tagged **[DOCKER]** or **[DB]** run locally only if a runtime is present (Docker Desktop, OrbStack, or `brew install colima docker docker-compose`). Otherwise they are verified by the CI `build` and `test-backend` jobs after Bright pushes. Every such step says which job verifies it.
- `no-console` is `warn` in this slice. Slice 2 flips it to `error` when the Nest logger replaces the console calls.
- Environment variable names `NEXTAUTH_SECRET`, `BACKEND_URL`, and `NEXT_PUBLIC_BACKEND_URL` stay in this slice because the app still uses NextAuth. Slice 2 renames them to `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `NEXT_PUBLIC_API_URL`.
- Work happens on the `develop` branch.

---

## File structure

Created:

- `.nvmrc` — Node major for nvm, fnm, and `actions/setup-node`.
- `eslint.config.mjs` — single flat ESLint config for all three workspaces.
- `.prettierignore` — generated and vendored paths Prettier must skip.
- `.dockerignore` — keeps `node_modules`, `.git`, build output, and docs out of image build contexts.
- `docker-compose.yml` — root runtime: `db`, `api`, `web`.
- `.env.example` — root env consumed by Compose.
- `backend/docker-entrypoint.sh` — migrate, seed when asked, start.
- `.github/dependabot.yml` — monthly npm and actions updates.
- `README.md` — interim, replaced in slice 7 (overwrites the current one).

Modified:

- `.gitignore` — artifacts, `next-env.d.ts`, uploads, `.env.test`, remove the invalid `./docs` line.
- `package.json` (root) — name, engines, workspaces order, scripts, tooling devDependencies.
- `backend/package.json` — name, engines, scripts pointing only at files that exist, `prisma` moved to dependencies.
- `frontend/package.json` — name, engines, scripts, self-reference and dead devDependencies removed.
- `shared/package.json` — name `@echo/shared`, no lint script.
- `lint-staged.config.js` — file globs for the flat config era.
- `backend/jest.setup.ts` — deterministic non-secret test env, no dotenv file.
- `backend/test/invites.e2e.spec.ts`, `backend/test/rbac.e2e.spec.ts`, `backend/test/rbac-403.e2e.spec.ts` — remove hardcoded `DATABASE_URL` overrides.
- `backend/prisma/seed.js` — demo seed gated by `SEED_DEMO`.
- `backend/Dockerfile`, `frontend/Dockerfile` — multi-stage production images.
- `frontend/next.config.js` — standalone output, monorepo tracing root, lint delegated to CI.
- `backend/.env.example`, `frontend/.env.example` — only variables the code reads.
- `.github/workflows/ci.yml` — three jobs, no swallowed failures.

Deleted (Task 2 unless noted): see the `git rm` list in Task 2, plus `.eslintrc.json` and `.eslintignore` in Task 5, `backend/test/channel-access.e2e.spec.ts` in Task 6, and `infra/` in Task 10. `backend/uploads/` and `backend/.env.test` disappear in Task 1 through the history rewrite.

---

### Task 1: Rewrite history to purge the uploads and the test secret

**Files:**

- No tree edits. History operation. After it, `backend/uploads/` and `backend/.env.test` no longer exist in any commit or in the working tree.

**Interfaces:**

- Consumes: clean working tree on `develop`, local `main` branch present.
- Produces: rewritten `develop` and `main`. All later tasks commit on top of the rewritten `develop`.

- [ ] **Step 1: Confirm preconditions**

Run:

```bash
git status --porcelain
git branch --show-current
git branch --list main
git rev-parse origin/develop-legacy
```

Expected: first command prints nothing; second prints `develop`; third prints `  main`; note the fourth value (call it `LEGACY_SHA`) for Step 7.

- [ ] **Step 2: Install git-filter-repo**

Run:

```bash
brew install git-filter-repo
git filter-repo --version
```

Expected: a version hash line, no error.

- [ ] **Step 3: Take a mirror backup in a sibling directory**

Run:

```bash
git clone --mirror . ../Echo-backup-before-filter.git
git -C ../Echo-backup-before-filter.git rev-parse develop main
```

Expected: two commit hashes printed. Keep this directory until slice 1 is merged.

- [ ] **Step 4: Record the before state**

Run:

```bash
git rev-list --all --count
git log --all --oneline -- backend/uploads backend/.env.test | wc -l
```

Expected: a commit count (note it), and `5` for the second command (4 commits touching uploads, 1 adding the env file).

- [ ] **Step 5: Run the rewrite**

Run:

```bash
git filter-repo --force --invert-paths --path backend/uploads --path backend/.env.test
```

Expected: output ends with `Completely finished after N seconds.` filter-repo removes the `origin` remote and all `refs/remotes/origin/*` on purpose.

- [ ] **Step 6: Verify the purge**

Run:

```bash
git log --all --oneline -- backend/uploads backend/.env.test | wc -l
ls backend/uploads backend/.env.test 2>&1
git branch
git rev-list --all --count
```

Expected: `0`; two `No such file or directory` lines; `* develop` and `  main`; a commit count equal to or lower than the Step 4 value (filter-repo prunes commits that became empty).

- [ ] **Step 7: Re-add the remote and confirm the untouched branch**

Run:

```bash
git remote add origin https://github.com/Bright-04/Echo.git
git fetch origin
git rev-parse origin/develop-legacy
git status -sb
```

Expected: the third command prints `LEGACY_SHA` from Step 1, proving `develop-legacy` needs no push. The fourth shows `develop` has diverged from `origin/develop`, which is expected.

- [ ] **Step 8: MANUAL (Bright): force-push the rewritten branches**

Bright runs, from the repository root:

```bash
git push --force origin develop main
```

This may be deferred to Task 12; if deferred, the Task 12 push must also be `--force`. After it runs, the executor verifies:

```bash
git fetch origin
git status -sb
```

Expected: `## develop...origin/develop` with no ahead or behind counts.

Notes to record in the Task 12 handoff: GitHub can keep the old objects reachable through pull-request refs and caches until its support team purges them. The value that was in `backend/.env.test` must be treated as compromised and never reused.

---

### Task 2: Remove artifacts, one-off scripts, dead configs, and platform deploy files

**Files:**

- Delete: listed in Step 1.
- Modify: `.gitignore`.

**Interfaces:**

- Produces: a tree with no tracked build output, no diagnostic scripts, and no Railway or Render files. Task 3 writes the README that replaces the deleted per-package READMEs. Task 4 relies on `frontend/package-lock.json` being gone.

- [ ] **Step 1: Remove the tracked files**

Run from the repository root:

```bash
git rm -r --quiet \
  .next \
  backend/prisma/prisma/dev.db \
  backend/test/auth.guard.spec.js backend/test/auth.guard.spec.js.map \
  backend/test/channels_messages.e2e.spec.js backend/test/channels_messages.e2e.spec.js.map \
  backend/test/invites.e2e.spec.js backend/test/invites.e2e.spec.js.map \
  backend/test/prisma.module.spec.js backend/test/prisma.module.spec.js.map \
  backend/test/rbac-403.e2e.spec.js backend/test/rbac-403.e2e.spec.js.map \
  backend/test/rbac.e2e.spec.js backend/test/rbac.e2e.spec.js.map \
  backend/test/roles.guard.spec.js backend/test/roles.guard.spec.js.map \
  backend/test/servers.e2e.spec.js backend/test/servers.e2e.spec.js.map \
  backend/test/users.e2e.spec.js backend/test/users.e2e.spec.js.map \
  backend/test/users.integration.spec.js backend/test/users.integration.spec.js.map \
  backend/test/ws.gateway.e2e.spec.js backend/test/ws.gateway.e2e.spec.js.map \
  backend/tmp \
  backend/prisma/schema.postgres.prisma backend/prisma/prepare-postgres.js backend/prisma/prepare-postgres.mjs \
  backend/prisma/scripts \
  backend/scripts \
  backend/README.md backend/.env.local.example \
  frontend/tsconfig.tsbuildinfo frontend/build-output.txt frontend/next-env.d.ts \
  frontend/scripts \
  frontend/app/SampleComponent.tsx \
  frontend/e2e/chat.spec.ts \
  frontend/package-lock.json \
  shared/README.md \
  tools \
  .huskyrc.json \
  docs/OAUTH.md \
  RAILWAY.md RAILWAY_SETUP_GUIDE.md render.yaml
```

Expected: exit 0. Then:

```bash
git ls-files | grep -E '^(\.next/|tools/|backend/(scripts|tmp)/|frontend/scripts/)|\.js\.map$|tsbuildinfo$|schema\.postgres|prepare-postgres|RAILWAY|render\.yaml|SampleComponent|OAUTH' | wc -l
```

Expected: `0`. (`infra/` itself stays until Task 10.)

- [ ] **Step 2: Rewrite `.gitignore`**

Replace the whole file with:

```gitignore
# Dependencies
node_modules/

# Build output
dist/
build/
out/
.next/
*.tsbuildinfo
frontend/next-env.d.ts

# Test and coverage output
coverage/
test-results/
playwright-report/

# Local environment files (examples are tracked)
.env
.env.*
!.env.example

# Runtime data
backend/uploads/
*.db
*.db-journal

# Logs
*.log
npm-debug.log*

# OS and editors
.DS_Store
Thumbs.db
.vscode/
.idea/
*.swp

# Personal notes
devlog.md
/development-logs
```

- [ ] **Step 3: Verify ignore rules behave**

Run:

```bash
for f in .env backend/.env.test backend/uploads/x.png frontend/next-env.d.ts; do
  git check-ignore -q "$f" && echo "ignored:     $f" || echo "NOT IGNORED: $f"
done
for f in backend/.env.example frontend/.env.example infra/.env.example; do
  git check-ignore -q "$f" && echo "IGNORED:     $f" || echo "not ignored: $f"
done
git status --short
```

Expected: the first loop prints four `ignored:` lines; the second prints three `not ignored:` lines; `git status --short` lists only the staged deletions plus an unstaged ` M .gitignore`.

Use `check-ignore -q` rather than `-v`: with `-v` the exit status is 0 whenever any pattern matches, including a negation, so a `!`-matched path looks ignored when it is not.

- [ ] **Step 4: Commit**

```bash
git add .gitignore
git commit -m "chore: remove build artifacts, one-off scripts, and platform deploy files

Removes tracked Next.js traces, a SQLite database, compiled test output,
tsbuildinfo, a build log, tmp SQL, the second Prisma schema and its copy
scripts, all backend and frontend diagnostic scripts, the socket test tool,
the sample component, the stale Playwright spec, the frontend lockfile,
husky v4 config, the OAuth guide, and the Railway and Render files. Adds
ignore rules so none of them return.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: Interim README

**Files:**

- Modify: `README.md` (full replacement).

**Interfaces:**

- Produces: a README where every sentence is true for the state at the end of slice 1. Slice 7 replaces it with the full version.

- [ ] **Step 1: Write the README**

Replace `README.md` with:

````markdown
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

To change secrets or ports, copy `.env.example` to `.env` and edit it.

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

## Quality checks

```bash
npm run lint          # ESLint across all workspaces
npm run format:check  # Prettier
npm run typecheck     # TypeScript in every workspace
npm test              # backend Jest suites (need DATABASE_URL) and frontend Vitest
```

CI runs the same checks plus a Docker image build on every push and pull request to `main` and `develop`.

## License

MIT. See [LICENSE](LICENSE).
````

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs(readme): replace with interim README during restructure

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Consolidate workspace manifests and the lockfile

**Files:**

- Create: `.nvmrc`
- Modify: `package.json`, `backend/package.json`, `frontend/package.json`, `shared/package.json`
- Regenerate: `package-lock.json`

**Interfaces:**

- Produces: workspace names `@echo/shared`, `@echo/backend`, `@echo/frontend`; root scripts `dev`, `build`, `lint`, `format`, `format:check`, `typecheck`, `test`; per-workspace `typecheck` scripts; `prisma` available at runtime in the backend. Tasks 5, 8, 9, and 11 depend on these script names.

- [ ] **Step 1: Create `.nvmrc`**

```
22
```

- [ ] **Step 2: Rewrite the root `package.json`**

```json
{
  "name": "echo",
  "private": true,
  "engines": {
    "node": ">=22"
  },
  "workspaces": ["shared", "backend", "frontend"],
  "scripts": {
    "dev": "concurrently -n api,web -c blue,green \"npm run dev --workspace backend\" \"npm run dev --workspace frontend\"",
    "build": "npm run build --workspaces --if-present",
    "lint": "eslint .",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "test": "npm test --workspaces --if-present",
    "prepare": "husky"
  },
  "devDependencies": {
    "@commitlint/cli": "^19.2.1",
    "@commitlint/config-conventional": "^19.1.0",
    "concurrently": "^9.1.0",
    "@typescript-eslint/eslint-plugin": "^7.9.0",
    "@typescript-eslint/parser": "^7.9.0",
    "eslint": "^8.57.0",
    "eslint-plugin-react": "^7.34.1",
    "eslint-plugin-react-hooks": "^7.0.1",
    "husky": "^9.0.11",
    "lint-staged": "^15.2.2",
    "prettier": "^3.2.5",
    "typescript": "^5.5.4"
  }
}
```

The ESLint 8 packages stay in this task so `npm run lint` keeps working until Task 5 replaces them. `tailwindcss`, `postcss`, and `autoprefixer` are removed from the root; they belong to the frontend only.

- [ ] **Step 3: Rewrite `backend/package.json`**

```json
{
  "name": "@echo/backend",
  "version": "0.1.0",
  "private": true,
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "dev": "ts-node-dev --respawn --transpile-only src/main.ts",
    "build": "prisma generate && tsc -p tsconfig.json",
    "start": "node dist/main.js",
    "typecheck": "prisma generate && tsc -p tsconfig.json --noEmit",
    "test": "prisma generate && jest --config jest.config.cjs --runInBand",
    "prisma:generate": "prisma generate",
    "prisma:migrate:dev": "prisma migrate dev",
    "prisma:migrate:deploy": "prisma migrate deploy",
    "prisma:seed": "prisma db seed",
    "prisma:studio": "prisma studio"
  },
  "prisma": {
    "seed": "node prisma/seed.js"
  },
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/config": "^3.0.0",
    "@nestjs/core": "^10.0.0",
    "@nestjs/passport": "^10.0.0",
    "@nestjs/platform-express": "^10.4.20",
    "@nestjs/platform-socket.io": "^10.0.0",
    "@nestjs/websockets": "^10.0.0",
    "@prisma/client": "^5.1.0",
    "@supabase/supabase-js": "^2.87.1",
    "bcrypt": "^6.0.0",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.0",
    "dotenv": "^16.0.0",
    "joi": "^17.9.2",
    "jsonwebtoken": "^9.0.0",
    "multer": "^2.0.2",
    "passport": "^0.6.0",
    "passport-jwt": "^4.0.0",
    "prisma": "^5.1.0",
    "reflect-metadata": "^0.1.13",
    "rxjs": "^7.8.0",
    "socket.io": "^4.7.5",
    "uuid": "^13.0.0"
  },
  "devDependencies": {
    "@nestjs/testing": "^10.0.0",
    "@types/bcrypt": "^6.0.0",
    "@types/express": "^4.17.17",
    "@types/jest": "^29.5.2",
    "@types/jsonwebtoken": "^8.5.9",
    "@types/multer": "^2.0.0",
    "@types/node": "^20.4.2",
    "@types/passport-jwt": "^3.0.7",
    "@types/supertest": "^2.0.12",
    "@types/uuid": "^10.0.0",
    "jest": "^29.6.1",
    "socket.io-client": "^4.7.5",
    "supertest": "^6.3.3",
    "ts-jest": "^29.1.0",
    "ts-node-dev": "^2.0.0",
    "typescript": "^5.1.6"
  }
}
```

Changes: `prisma` moved to dependencies because the container runs `prisma migrate deploy` at start; scripts that pointed at deleted files removed (`prisma:prepare:postgres`, `prisma:migrate:postgres`, `seed:postgres`, `db:seed`, `dev:seed`, `ci:setup`, `sanity`, `lint`); the invalid `--preview-feature` flag removed from `prisma:migrate:dev`; `@types/socket.io` removed because socket.io ships its own types; `eslint` removed because the root lints everything.

- [ ] **Step 4: Rewrite `frontend/package.json`**

```json
{
  "name": "@echo/frontend",
  "version": "0.1.0",
  "private": true,
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "next typegen && tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@radix-ui/react-alert-dialog": "^1.1.15",
    "@radix-ui/react-dialog": "^1.1.15",
    "@radix-ui/react-label": "^2.1.8",
    "@radix-ui/react-select": "^2.2.6",
    "@radix-ui/react-slot": "^1.2.3",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "date-fns": "^4.1.0",
    "framer-motion": "^12.23.25",
    "jsonwebtoken": "^9.0.2",
    "lucide-react": "^0.548.0",
    "next": "^15.5.9",
    "next-auth": "^4.24.13",
    "react": "^18.0.0",
    "react-dom": "^18.0.0",
    "react-icons": "^5.5.0",
    "socket.io-client": "^4.8.1",
    "sonner": "^2.0.7",
    "tailwind-merge": "^3.3.1"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.9.1",
    "@testing-library/react": "^16.3.0",
    "@testing-library/user-event": "^14.6.1",
    "@types/node": "^20.0.0",
    "@types/react": "^18.0.0",
    "autoprefixer": "^10.4.21",
    "jsdom": "^27.2.0",
    "postcss": "^8.5.6",
    "tailwindcss": "^3.4.18",
    "typescript": "5.5.4",
    "vitest": "^4.0.12"
  }
}
```

Changes: the `echo-monorepo: file:..` self-reference, `@shadcn/ui`, `rimraf`, `dependenciesMeta`, the `check:auth` and `lint` scripts are gone; `test` runs once instead of entering watch mode; `typecheck` generates route types first because `next-env.d.ts` is no longer tracked. `next-auth`, `jsonwebtoken`, `framer-motion`, and `react-icons` stay until slice 2.

- [ ] **Step 5: Rewrite `shared/package.json`**

```json
{
  "name": "@echo/shared",
  "version": "0.1.0",
  "private": true,
  "engines": {
    "node": ">=22"
  },
  "main": "index.ts",
  "types": "index.ts",
  "devDependencies": {
    "typescript": "5.5.4"
  }
}
```

- [ ] **Step 6: Regenerate the lockfile and install**

Run:

```bash
rm -rf node_modules backend/node_modules frontend/node_modules shared/node_modules package-lock.json
npm install
```

Expected: exit 0, one `package-lock.json` at the root. If npm reports a peer dependency conflict, resolve it by pinning the conflicting package to a compatible version in the owning workspace's `package.json`; do not use `--legacy-peer-deps` or `--force`.

- [ ] **Step 7: Verify a clean install reproduces**

Run:

```bash
rm -rf node_modules backend/node_modules frontend/node_modules shared/node_modules
npm ci
npm ls --depth=0 --workspace frontend 2>&1 | grep -c echo-monorepo || echo "self-reference gone"
node -e "console.log(require('./node_modules/prisma/package.json').version)"
```

Expected: `npm ci` exits 0; the fallback text prints; a Prisma 5.x version prints.

- [ ] **Step 8: Verify build and typecheck**

Run:

```bash
npm run typecheck
npm run build --workspace backend
NEXTAUTH_SECRET=build-time-placeholder NEXTAUTH_URL=http://localhost:3000 npm run build --workspace frontend
```

Expected: all three exit 0. The placeholder env is required only because NextAuth evaluates its options during `next build`; slice 2 removes that need. If `next build` fails only because ESLint runs inside the build, add `eslint: { ignoreDuringBuilds: true }` to the `nextConfig` object in `frontend/next.config.js` and include that file in this task's commit (Task 9 keeps the setting). For any other failure stop and report; do not patch application code in this task.

- [ ] **Step 9: Commit**

```bash
git add .nvmrc package.json package-lock.json backend/package.json frontend/package.json shared/package.json
git commit -m "build: consolidate workspaces under one lockfile and target Node 22

Renames workspaces to @echo/*, declares Node >=22, removes the frontend's
self-reference on the repository root and its own lockfile, drops root
Tailwind/PostCSS, moves prisma to runtime dependencies for container
migrations, removes scripts that pointed at deleted files, and adds
typecheck scripts per workspace.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: ESLint 9 flat config, Prettier ignore, and hook globs

**Files:**

- Create: `eslint.config.mjs`, `.prettierignore`
- Modify: `package.json` (root devDependencies), `lint-staged.config.js`
- Delete: `.eslintrc.json`, `.eslintignore`

**Interfaces:**

- Produces: `npm run lint` and `npm run format:check` exit 0 on the whole repository. Task 11's `lint` job runs exactly these.

- [ ] **Step 1: Swap the ESLint packages**

Run:

```bash
npm uninstall -D @typescript-eslint/eslint-plugin @typescript-eslint/parser eslint eslint-plugin-react eslint-plugin-react-hooks
npm install -D eslint@^9 @eslint/js typescript-eslint eslint-plugin-react eslint-plugin-react-hooks eslint-config-prettier globals
node -e "console.log(Object.keys(require('eslint-plugin-react-hooks').configs))"
node -e "console.log(Object.keys(require('eslint-plugin-react').configs.flat))"
```

Expected: installs succeed. The third command lists a key named `recommended` (flat config in v6 and later) and possibly `recommended-latest`; the fourth lists `recommended` and `jsx-runtime`. If `recommended` is missing from react-hooks, use `recommended-latest` in Step 2.

- [ ] **Step 2: Write `eslint.config.mjs`**

```js
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      'frontend/next-env.d.ts',
      'docs/**',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['**/*.{js,cjs,mjs,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser, ...globals.es2023 },
    },
    rules: {
      // Becomes 'error' in slice 2 once the Nest logger replaces console calls.
      'no-console': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  },

  {
    // CommonJS config and script files legitimately use require().
    files: ['**/*.js', '**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },

  {
    files: ['frontend/**/*.{ts,tsx}'],
    ...react.configs.flat.recommended,
    ...react.configs.flat['jsx-runtime'],
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off',
    },
  },

  {
    files: ['backend/test/**/*.ts', '**/*.spec.ts', '**/*.test.ts', '**/*.test.tsx'],
    languageOptions: { globals: { ...globals.jest } },
  },

  prettier,
];
```

- [ ] **Step 3: Write `.prettierignore`**

```
node_modules
dist
.next
coverage
package-lock.json
*.tsbuildinfo
backend/prisma/migrations
docs/openapi.json
```

- [ ] **Step 4: Update `lint-staged.config.js`**

```js
module.exports = {
  '*.{js,cjs,mjs,ts,tsx}': ['prettier --write', 'eslint --fix'],
  '*.{json,css,md,yml,yaml}': ['prettier --write'],
};
```

- [ ] **Step 5: Remove the legacy config**

Run:

```bash
git rm --quiet .eslintrc.json .eslintignore
```

- [ ] **Step 6: Run lint and fix what it reports**

Run:

```bash
npm run lint
```

Expected on first run: possibly errors. Fix by this policy, in order:

1. If the error is in a file that slice 2 deletes (`frontend/lib/auth.ts`, `frontend/app/api/**`, `frontend/app/debug-token/**`, `frontend/app/force-reauth/**`, `frontend/app/login/**`, `frontend/components/AuthGuard.tsx`, `frontend/components/PageTransition.tsx`, `frontend/components/NavigationLoader.tsx`, `frontend/components/ConnectionBanner.tsx`, `backend/src/protected.controller.ts`), make the smallest local fix. For `require()` calls in TypeScript, convert to `import X from '...'` at the top of the file.
2. If a rule fires widely across files that later slices rewrite, downgrade that one rule to `'warn'` inside the config with a comment starting `// TEMP(slice-N):` naming the slice that removes the downgrade.
3. Never add inline `eslint-disable` comments.

Run again until:

```bash
npm run lint
```

Expected: exit 0. Warnings are allowed; errors are not.

- [ ] **Step 7: Format the repository once and verify**

Run:

```bash
npm run format
npm run format:check
```

Expected: the second command exits 0 with `All matched files use Prettier code style!`.

- [ ] **Step 8: Verify the hooks still run**

Run:

```bash
ls node_modules/.bin/lint-staged node_modules/.bin/eslint node_modules/.bin/prettier
cat .husky/pre-commit .husky/commit-msg
```

Expected: three paths; `npx lint-staged` and `npx --no -- commitlint --edit $1`.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "build: move to ESLint 9 flat config and format the repository

Replaces the legacy .eslintrc with a single flat config covering all
workspaces (typescript-eslint, react, react-hooks, prettier), adds a
Prettier ignore file, updates lint-staged globs, and applies Prettier
once across the tree. no-console is a warning until the logger lands in
slice 2.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: Decouple backend tests from the deleted env file

**Files:**

- Modify: `backend/jest.setup.ts`, `backend/test/invites.e2e.spec.ts`, `backend/test/rbac.e2e.spec.ts`, `backend/test/rbac-403.e2e.spec.ts`
- Delete: `backend/test/channel-access.e2e.spec.ts`

**Interfaces:**

- Produces: the backend suite reads `DATABASE_URL` from the environment and falls back to a test database, and reads `NEXTAUTH_SECRET` from the environment with a non-secret default. Task 11's `test-backend` job sets both.

- [ ] **Step 1: Rewrite `backend/jest.setup.ts`**

```ts
// Deterministic, non-secret test environment. CI and local runs may override
// DATABASE_URL; nothing here is a real credential.
process.env.NODE_ENV = 'test';
process.env.NEXTAUTH_SECRET ??= 'test-secret-not-for-production';
process.env.DATABASE_URL ??= 'postgresql://echo:echo@localhost:5432/echo_test?schema=public';
```

- [ ] **Step 2: Remove hardcoded database overrides from three suites**

In `backend/test/invites.e2e.spec.ts`, delete these lines inside `beforeAll`:

```ts
// Use main echo database
process.env.DATABASE_URL = `postgresql://echo:echo@localhost:5432/echo?schema=public`;
// Force production mode to enable RBAC checks
process.env.NODE_ENV = 'production';
```

and in `afterAll` delete:

```ts
// Restore test mode
process.env.NODE_ENV = 'test';
```

In `backend/test/rbac.e2e.spec.ts`, delete inside `beforeAll`:

```ts
process.env.DATABASE_URL = `postgresql://echo:echo@localhost:5432/echo?schema=public`;
process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'test-secret';
```

In `backend/test/rbac-403.e2e.spec.ts`, delete inside `beforeAll`:

```ts
process.env.DATABASE_URL = `postgresql://echo:echo@localhost:5432/echo?schema=public`;
process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'test-secret';
// Force production mode to enable RBAC checks
process.env.NODE_ENV = 'production';
```

and in `afterAll` delete:

```ts
// Reset environment
process.env.NODE_ENV = 'test';
```

- [ ] **Step 3: Delete the suite that cannot pass**

Run:

```bash
git rm --quiet backend/test/channel-access.e2e.spec.ts
```

Reason recorded in the commit: it reads `res.body.token` from the register endpoint, which returns no token, and posts to `POST /servers/:id/members`, which does not exist. Slice 3 writes the replacement.

- [ ] **Step 4: Verify**

Run:

```bash
grep -rn "echo:echo@localhost:5432/echo?schema" backend/test || echo "no hardcoded database URLs"
grep -rn "NODE_ENV = 'production'" backend/test/invites.e2e.spec.ts backend/test/rbac-403.e2e.spec.ts || echo "no env mutation"
npx jest --config backend/jest.config.cjs --rootDir backend --listTests | wc -l
```

Expected: the two fallback texts; `13`.

- [ ] **Step 5: [DB] Run the suite if a database is available**

If Postgres is reachable at the default URL from Step 1 with the migrations applied, run:

```bash
npm test --workspace backend
```

Otherwise this is verified by the `test-backend` CI job in Task 12.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "test(backend): read test env from the environment, drop impossible suite

jest.setup sets deterministic non-secret defaults instead of loading a
committed .env.test. Three suites no longer overwrite DATABASE_URL with a
hardcoded local database. channel-access.e2e is removed because it reads a
token the register endpoint never returns and calls a route that does not
exist; slice 3 replaces it.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Demo seed gated by SEED_DEMO

**Files:**

- Modify: `backend/prisma/seed.js` (full replacement)

**Interfaces:**

- Consumes: `bcrypt` and `@prisma/client` from backend dependencies.
- Produces: idempotent seed run by `backend/docker-entrypoint.sh` (Task 8) when `SEED_DEMO=true`. Demo users `alice` and `bob`, password from `SEED_DEMO_PASSWORD` defaulting to `demo-password`. The README from Task 3 documents these.

- [ ] **Step 1: Write the seed**

```js
#!/usr/bin/env node
/**
 * Demo seed. Runs only when SEED_DEMO=true and the users table is empty.
 * Creates two users, one server, a public and a private channel, and a few
 * messages so a fresh Compose stack has something to show.
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'demo-password';

async function main() {
  if (process.env.SEED_DEMO !== 'true') {
    console.log('seed: SEED_DEMO is not "true", skipping');
    return;
  }

  const existing = await prisma.user.count();
  if (existing > 0) {
    console.log(`seed: ${existing} user(s) already present, skipping`);
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const alice = await prisma.user.create({
    data: { username: 'alice', email: 'alice@example.com', name: 'Alice', password: passwordHash },
  });
  const bob = await prisma.user.create({
    data: { username: 'bob', email: 'bob@example.com', name: 'Bob', password: passwordHash },
  });

  const server = await prisma.server.create({
    data: {
      name: 'Echo Demo',
      description: 'A seeded server to explore Echo.',
      ownerId: alice.id,
      members: {
        create: [
          { userId: alice.id, role: 'OWNER' },
          { userId: bob.id, role: 'MEMBER' },
        ],
      },
    },
  });

  const general = await prisma.channel.create({
    data: { serverId: server.id, name: 'general', description: 'Public chat', isPublic: true },
  });

  await prisma.channel.create({
    data: {
      serverId: server.id,
      name: 'staff',
      description: 'Private channel, owner only',
      isPublic: false,
      members: { create: [{ userId: alice.id }] },
    },
  });

  await prisma.message.createMany({
    data: [
      { channelId: general.id, authorId: alice.id, content: 'Welcome to Echo!' },
      { channelId: general.id, authorId: bob.id, content: 'Hi Alice, the demo works.' },
      {
        channelId: general.id,
        authorId: alice.id,
        content: 'Sign in as bob in another browser to chat live.',
      },
    ],
  });

  console.log('seed: created users alice and bob, server "Echo Demo", channels general and staff');
}

main()
  .catch((err) => {
    console.error('seed: failed', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
```

- [ ] **Step 2: Verify syntax and the gate**

Run:

```bash
node --check backend/prisma/seed.js
cd backend && SEED_DEMO=false DATABASE_URL=postgresql://x:y@localhost:1/none node prisma/seed.js; cd ..
```

Expected: first prints nothing; second prints `seed: SEED_DEMO is not "true", skipping` and exits 0 without connecting (the gate runs before any query).

- [ ] **Step 3: [DB] Run against a database if available**

```bash
cd backend && SEED_DEMO=true npx prisma db seed; cd ..
```

Expected: `seed: created users alice and bob ...`. A second run prints `seed: 2 user(s) already present, skipping`. Otherwise verified when Bright runs Compose in Task 12.

- [ ] **Step 4: Commit**

```bash
git add backend/prisma/seed.js
git commit -m "feat(seed): demo users and server gated by SEED_DEMO

Replaces the email-only seed and the separate create-admin script with one
idempotent demo seed: alice (owner) and bob (member) with a documented demo
password, a server, a public and a private channel, and starter messages.
Runs only when SEED_DEMO=true and the users table is empty.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Backend production image

**Files:**

- Modify: `backend/Dockerfile` (full replacement)
- Create: `backend/docker-entrypoint.sh`, `.dockerignore` (root)

**Interfaces:**

- Consumes: root lockfile and `@echo/backend` scripts from Task 4; `prisma` in runtime dependencies; seed from Task 7.
- Produces: image that listens on 4000, serves `/health`, applies migrations at start, seeds when `SEED_DEMO=true`, writes uploads to `/app/backend/uploads`. Task 10 builds it with context `.` and file `backend/Dockerfile`.

- [ ] **Step 1: Write the root `.dockerignore`**

```
.git
.github
docs
**/node_modules
**/dist
**/.next
**/coverage
**/*.md
!README.md
**/.env
**/.env.*
!**/.env.example
backend/uploads
```

- [ ] **Step 2: Write `backend/docker-entrypoint.sh`**

```sh
#!/bin/sh
set -eu

echo "api: applying migrations"
npx prisma migrate deploy

if [ "${SEED_DEMO:-false}" = "true" ]; then
  echo "api: seeding demo data if the database is empty"
  node prisma/seed.js
fi

echo "api: starting"
exec node dist/main.js
```

- [ ] **Step 3: Write `backend/Dockerfile`**

Build context is the repository root.

```dockerfile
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
```

Why `--ignore-scripts`: the root `prepare` script runs `husky`, which is not installed in a workspace-only install and would fail the build. `bcrypt` 6 ships prebuilt binaries and does not need its install script. Prisma's client is generated by the backend `build` script in the build stage.

- [ ] **Step 4: [DOCKER] Build and smoke-test the image**

```bash
docker build -f backend/Dockerfile -t echo-api .
docker run --rm echo-api node -e "require('bcrypt'); const {PrismaClient}=require('@prisma/client'); new PrismaClient(); console.log('runtime deps load')"
```

Expected: build succeeds; the run prints `runtime deps load`. Without a local runtime, the `build` CI job in Task 11 verifies the build.

- [ ] **Step 5: Commit**

```bash
git add .dockerignore backend/Dockerfile backend/docker-entrypoint.sh
git commit -m "build(api): multi-stage production image with migrate-on-start

Builds from the repository root so the single lockfile is honoured, keeps
dev dependencies out of the runtime stage, runs as a non-root user, applies
migrations and optionally seeds demo data at start, and exposes a health
check on /health.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 9: Frontend production image

**Files:**

- Modify: `frontend/Dockerfile` (full replacement), `frontend/next.config.js` (full replacement)

**Interfaces:**

- Consumes: root lockfile and `@echo/frontend` scripts from Task 4.
- Produces: image serving Next.js standalone output on 3000. Task 10 builds it with context `.` and file `frontend/Dockerfile`, passing build arg `NEXT_PUBLIC_BACKEND_URL`.

- [ ] **Step 1: Rewrite `frontend/next.config.js`**

```js
const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Self-contained server for the Docker runner stage.
  output: 'standalone',
  // Monorepo: trace hoisted dependencies from the repository root.
  outputFileTracingRoot: path.join(__dirname, '..'),
  // Linting runs in CI on the whole repository; do not run it again inside the build.
  eslint: { ignoreDuringBuilds: true },
};

module.exports = nextConfig;
```

- [ ] **Step 2: Write `frontend/Dockerfile`**

Build context is the repository root.

```dockerfile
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
  CMD wget -q --spider http://localhost:3000/ || exit 1
CMD ["node", "frontend/server.js"]
```

With `outputFileTracingRoot` at the monorepo root, the standalone folder contains `frontend/server.js` and a root `node_modules`, which is why the runner copies it to `/app` and starts `frontend/server.js`.

- [ ] **Step 3: Verify the build locally without Docker**

```bash
NEXTAUTH_SECRET=build-time-placeholder NEXTAUTH_URL=http://localhost:3000 npm run build --workspace frontend
ls frontend/.next/standalone/frontend/server.js frontend/.next/standalone/node_modules >/dev/null && echo "standalone layout ok"
```

Expected: build exits 0; `standalone layout ok`.

- [ ] **Step 4: [DOCKER] Build the image**

```bash
docker build -f frontend/Dockerfile -t echo-web .
```

Expected: success. Otherwise verified by the `build` CI job.

- [ ] **Step 5: Commit**

```bash
git add frontend/Dockerfile frontend/next.config.js
git commit -m "build(web): multi-stage standalone Next.js image

Uses Next standalone output with the monorepo root as tracing root, runs as
a non-root user, and delegates linting to CI. Build-time NextAuth
placeholders are temporary until slice 2 removes NextAuth.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 10: Root Compose and environment examples

**Files:**

- Create: `docker-compose.yml`, `.env.example`
- Modify: `backend/.env.example`, `frontend/.env.example` (full replacements)
- Delete: `infra/`

**Interfaces:**

- Consumes: images from Tasks 8 and 9.
- Produces: `docker compose up --build` starts `db`, `api`, `web` with health-gated ordering. Task 11's `build` job runs `docker compose build`.

- [ ] **Step 1: Write `docker-compose.yml`**

```yaml
# Echo runtime. `docker compose up --build` starts everything;
# `docker compose up db` starts only Postgres for local development.
# Every variable has a development default so a fresh clone runs with no .env.
# Copy .env.example to .env to override any of them.

services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-echo}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-echo}
      POSTGRES_DB: ${POSTGRES_DB:-echo}
    ports:
      - '${POSTGRES_PORT:-5432}:5432'
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U ${POSTGRES_USER:-echo} -d ${POSTGRES_DB:-echo}']
      interval: 5s
      timeout: 5s
      retries: 12

  api:
    build:
      context: .
      dockerfile: backend/Dockerfile
    environment:
      NODE_ENV: production
      PORT: 4000
      DATABASE_URL: postgresql://${POSTGRES_USER:-echo}:${POSTGRES_PASSWORD:-echo}@db:5432/${POSTGRES_DB:-echo}?schema=public
      # Shared with web while NextAuth is in use (slice 2 replaces this).
      NEXTAUTH_SECRET: ${NEXTAUTH_SECRET:-dev-only-insecure-secret-change-me}
      FRONTEND_URL: http://localhost:3000
      # Browser-reachable base used to build attachment URLs (slice 4 removes this).
      BACKEND_URL: http://localhost:4000
      USE_LOCAL_STORAGE: 'true'
      SEED_DEMO: ${SEED_DEMO:-true}
      SEED_DEMO_PASSWORD: ${SEED_DEMO_PASSWORD:-demo-password}
    ports:
      - '4000:4000'
    volumes:
      - api_uploads:/app/backend/uploads
    depends_on:
      db:
        condition: service_healthy

  web:
    build:
      context: .
      dockerfile: frontend/Dockerfile
      args:
        NEXT_PUBLIC_BACKEND_URL: http://localhost:4000
    environment:
      NODE_ENV: production
      NEXTAUTH_SECRET: ${NEXTAUTH_SECRET:-dev-only-insecure-secret-change-me}
      NEXTAUTH_URL: http://localhost:3000
      # Server-side calls stay on the Compose network; browser calls use localhost.
      BACKEND_URL: http://api:4000
      NEXT_PUBLIC_BACKEND_URL: http://localhost:4000
    ports:
      - '3000:3000'
    depends_on:
      api:
        condition: service_healthy

volumes:
  pgdata:
  api_uploads:
```

- [ ] **Step 2: Write the root `.env.example`**

```dotenv
# Copy to .env to override the development defaults in docker-compose.yml.
# Generate a secret with: openssl rand -hex 32

POSTGRES_USER=echo
POSTGRES_PASSWORD=echo
POSTGRES_DB=echo
POSTGRES_PORT=5432

NEXTAUTH_SECRET=replace-with-openssl-rand-hex-32

# Seed demo users and content on first start.
SEED_DEMO=true
SEED_DEMO_PASSWORD=demo-password
```

- [ ] **Step 3: Rewrite `backend/.env.example`**

Only variables the backend code reads today.

```dotenv
# Copy to backend/.env for local development without Docker.

# Required
DATABASE_URL=postgresql://echo:echo@localhost:5432/echo?schema=public
NEXTAUTH_SECRET=replace-with-openssl-rand-hex-32

# Optional
PORT=4000
FRONTEND_URL=http://localhost:3000
BACKEND_URL=http://localhost:4000

# Storage: local disk (default) or Supabase
USE_LOCAL_STORAGE=true
# SUPABASE_URL=
# SUPABASE_SERVICE_KEY=
# SUPABASE_BUCKET=echo-uploads

# Demo seed
SEED_DEMO=true
SEED_DEMO_PASSWORD=demo-password
```

- [ ] **Step 4: Rewrite `frontend/.env.example`**

```dotenv
# Copy to frontend/.env.local for local development without Docker.

NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=replace-with-the-same-value-as-the-backend

# Server-side (Next.js) calls to the API
BACKEND_URL=http://localhost:4000
# Browser calls to the API (inlined at build time)
NEXT_PUBLIC_BACKEND_URL=http://localhost:4000

# Optional OAuth providers
# GOOGLE_CLIENT_ID=
# GOOGLE_CLIENT_SECRET=
# GITHUB_ID=
# GITHUB_SECRET=
```

- [ ] **Step 5: Remove the old infra directory**

```bash
git rm -r --quiet infra
```

- [ ] **Step 6: Validate the YAML without Docker**

```bash
ruby -ryaml -e 'YAML.load_file("docker-compose.yml"); puts "compose yaml parses"'
grep -c '|| true' docker-compose.yml || echo "no swallowed failures"
```

Expected: `compose yaml parses`; the fallback text.

- [ ] **Step 7: [DOCKER] Bring the stack up and sign in**

```bash
docker compose up --build -d
docker compose ps
curl -fsS http://localhost:4000/health
curl -fsS -o /dev/null -w '%{http_code}\n' http://localhost:3000/
docker compose logs api | grep -E "seed:|Backend listening"
```

Expected: all three services `healthy`; `{"ok":true,...}`; `200`; a seed line and the listening line. Then in a browser: open http://localhost:3000/signin, sign in as `alice` with `demo-password`, see the "Echo Demo" server and the `general` channel. Without a local runtime, Bright performs this check in Task 12 after pulling the branch.

- [ ] **Step 8: Commit**

```bash
git add docker-compose.yml .env.example backend/.env.example frontend/.env.example
git commit -m "build: root Docker Compose with production images and demo seed

Replaces infra/ dev-server Compose with a root file that builds the api
and web images, gates startup on health checks, persists Postgres and
uploads on named volumes, seeds demo data by default, and runs with no
.env thanks to development defaults. Env examples now list only variables
the code reads.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 11: CI that can fail, plus Dependabot

**Files:**

- Modify: `.github/workflows/ci.yml` (full replacement)
- Create: `.github/dependabot.yml`

**Interfaces:**

- Consumes: root scripts from Task 4, flat config from Task 5, test env from Task 6, Compose from Task 10.
- Produces: three required jobs `lint`, `test-backend`, `build`. Slice 7 adds `test-frontend` and `e2e`.

- [ ] **Step 1: Write `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint:
    name: Lint, format, typecheck
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run format:check
      - run: npm run typecheck

  test-backend:
    name: Backend tests
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: echo
          POSTGRES_PASSWORD: echo
          POSTGRES_DB: echo_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U echo -d echo_test"
          --health-interval 5s
          --health-timeout 5s
          --health-retries 12
    env:
      DATABASE_URL: postgresql://echo:echo@localhost:5432/echo_test?schema=public
      NEXTAUTH_SECRET: ci-test-secret-not-a-real-secret
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run prisma:migrate:deploy --workspace backend
      - run: npm test --workspace backend

  build:
    name: Docker images
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - run: docker compose build
```

- [ ] **Step 2: Write `.github/dependabot.yml`**

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: monthly
    groups:
      minor-and-patch:
        update-types: [minor, patch]
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: monthly
```

- [ ] **Step 3: Verify**

```bash
ruby -ryaml -e 'YAML.load_file(".github/workflows/ci.yml"); YAML.load_file(".github/dependabot.yml"); puts "workflow yaml parses"'
grep -c '|| true' .github/workflows/ci.yml || echo "no swallowed failures"
grep -c 'continue-on-error' .github/workflows/ci.yml || echo "no continue-on-error"
```

Expected: `workflow yaml parses` and both fallback texts.

- [ ] **Step 4: Commit**

```bash
git add .github/workflows/ci.yml .github/dependabot.yml
git commit -m "ci: lint, backend tests on Postgres, and image builds that can fail

Replaces the workflow whose every step ended in '|| true' with three jobs:
lint plus format check plus typecheck, backend Jest against a Postgres
service container with migrations applied, and docker compose build. Adds
monthly Dependabot for npm and actions.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 12: Push, observe CI, and reconcile the backend suites

**Files:**

- Possibly modify or delete: files under `backend/test/` depending on CI results.

**Interfaces:**

- Consumes: everything above.
- Produces: green `lint`, `test-backend`, and `build` jobs on `develop`. Slice 1 exit.

- [ ] **Step 1: MANUAL (Bright): push develop**

If Task 1 Step 8 already ran:

```bash
git push origin develop
```

If it was deferred:

```bash
git push --force origin develop main
```

- [ ] **Step 2: Check the run**

The executor cannot use `gh`. Check with the public API (repository is public):

```bash
curl -fsS "https://api.github.com/repos/Bright-04/Echo/actions/runs?branch=develop&per_page=1" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const r=JSON.parse(s).workflow_runs[0];console.log(r.status,r.conclusion,r.html_url)})"
```

Expected after a few minutes: `completed success <url>`. If `completed failure`, Bright opens the URL and pastes the failing job's log into the session, or the executor fetches job logs through the API URL printed on the run page.

- [ ] **Step 3: Reconcile failures by rule**

For each failing job:

- `lint`: fix the reported files following Task 5 Step 6's policy.
- `build`: fix the Dockerfile or Compose file; the most likely causes are a missing `mkdir` before a `COPY --from` of an absent directory, or a package with an install script that `--ignore-scripts` skipped. Never disable the job.
- `test-backend`: for each failing suite, decide with this rule. If the suite tests behaviour that a later slice rewrites (auth, roles guard, invites, channels, messages, uploads, socket gateway, voice) and the failure is in the test's own setup or in assertions that accept two outcomes, delete the suite and name the replacing slice in the commit body. If the failure shows a real regression caused by this slice (for example a missing environment variable or a script rename), fix the cause. Never edit an assertion to make it pass.

Commit each fix with a conventional message and the trailer, then return to Step 1.

- [ ] **Step 4: MANUAL (Bright): run the stack once on a machine with Docker**

```bash
git pull
docker compose up --build -d
```

Sign in at http://localhost:3000/signin as `alice` / `demo-password`, open `general`, send a message. Report the result. If the sign-in fails, the executor treats it as a regression under Step 3.

- [ ] **Step 5: Record slice 1 exit**

Confirm all of:

- Fresh clone plus `npm ci` succeeds. `npm run lint`, `npm run format:check`, `npm run typecheck` exit 0 locally.
- CI on `develop` shows `lint`, `test-backend`, and `build` green.
- `git log --all -- backend/uploads backend/.env.test` is empty on `origin/develop` and `origin/main`.
- The Compose stack starts and a seeded user can sign in.

Then update the project memory note to say slice 1 is complete and slice 2 is next.
