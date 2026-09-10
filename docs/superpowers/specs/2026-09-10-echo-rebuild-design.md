# Echo rebuild design

Date: 2026-09-10
Status: approved by Bright in review, section by section
Baseline branch: `develop` (checked out from `origin/develop`, 42 commits ahead of `main`, never merged)

## 1. Summary

Echo is a Discord-style chat application: NestJS 10 + Prisma 5 on PostgreSQL for the API, Next.js 15 + React 18 for the UI, Socket.IO for realtime, npm workspaces monorepo. The codebase was produced in AI-assisted bursts between November and December 2025 and never consolidated. It has real, mostly working features wrapped in duplicated logic, debug scaffolding, security holes, tests that cannot fail, and documentation that overclaims.

This document specifies the target architecture and the order of work to turn it into a portfolio-grade project: honest, secure by default, tested, runnable in one command, and documented truthfully.

## 2. Current state (audit summary)

### 2.1 Security

- Four user endpoints return the full Prisma user row, including the bcrypt password hash. Two of them are public.
- User creation is public and unauthenticated. The body type is a TypeScript alias, so the validation pipe skips it and any caller can set `isAdmin: true`.
- Private-channel access is enforced on the socket path but not on the REST path. Any server member can read or write a private channel over HTTP.
- Any authenticated user can read any server and list its members, including emails.
- WebRTC signaling forwards offers, answers, and ICE candidates to any target user ID without checking either party is in the voice channel.
- Presence is broadcast to every connected client regardless of shared servers.
- Debug surfaces are shipped as product: a route that returns a prefix of the signing secret, a token debug page, a force-reauth page. The JWT strategy logs a prefix of the secret at startup. The request interceptor logs a prefix of every bearer token.
- A signing secret is committed in `backend/.env.test`. Thirteen megabytes of real avatar and attachment files are committed under `backend/uploads/`.
- Uploaded attachments are served as static files with no authorization.
- Invite codes on the server side use `Math.random`.
- The frontend and backend share one `NEXTAUTH_SECRET`. The frontend re-signs the NextAuth session payload with it and hands the result to the browser. Three places decode that token differently.

### 2.2 Structure and duplication

- The user-ID extraction snippet was copy-pasted 15 times on `main`. `develop` centralised most copies but missed one.
- `RolesGuard` infers the server context by string-matching the route path and reading the body. Roughly twenty inline membership checks duplicate it in controllers and the gateway.
- Two Prisma schema files exist. Two copy scripts overwrite one with the other. The Docker start command runs one of them.
- The `shared` workspace is imported by nothing. Its types contradict the Prisma models. The frontend has a third set of types that contradicts both, and components define a fourth set locally.
- The frontend depends on the repository root as a package.
- Thirteen backend one-off scripts, five frontend diagnostic scripts, one socket test tool, a sample component, a duplicate login page, a stray protected controller, a doubly registered AuthService.
- The root layout is a client component with a route-config export that client components cannot use. This was done in the last five commits to get past Railway build errors and disables server rendering for the whole app.
- Three pages add an artificial minimum loading delay. Two components use window globals to trigger refreshes elsewhere. A full-screen overlay plays on every navigation. The socket is created per page, so presence in the sidebar is stale outside a channel view.
- The landing page links to nine routes that do not exist and shows a fake screenshot carousel and a comparison table with nothing compared.

### 2.3 Tests and CI

- Fourteen backend suites all connect to one hardcoded local database and truncate its tables. Three mutate `process.env` at runtime. Run-in-band is mandatory.
- The RBAC suite accepts either 204 or 403 as a pass. The channel-access suite reads a token that the register endpoint never returns, then posts to a route that does not exist. The voice suite binds a fixed port and races its own callbacks.
- Every CI step ends in `|| true`. CI cannot fail. There is no database service in CI.
- The Playwright spec targets a signin form and credentials that no longer exist.
- The README claims "battle-tested", "production-ready", and a passing test count that a fresh clone cannot reproduce.

### 2.4 Repository hygiene

- Tracked artifacts: Next trace files, a SQLite database with data, 22 compiled test outputs, a tsbuildinfo, a build log with Windows absolute paths, a tmp SQL file with a specific user's IDs.
- Two lockfiles for one workspace. Husky v4 config beside v9 hooks. Tailwind 4 at the root, Tailwind 3 in the frontend. An ESLint override that parses Markdown as JavaScript.
- Three documented ways to run the app: Compose starting dev servers with source mounted, a Railway guide, a Render blueprint.

## 3. Decisions

| Decision          | Choice                                 | Rationale                                                                                                                                                       |
| ----------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline          | `develop`                              | Holds three weeks of working features (attachments, edit/delete, private channels, settings, presence, typing, voice) and already fixed two structural defects. |
| Purpose           | Portfolio / showcase                   | Optimise for a reviewer who reads the code and README, then clones and runs it.                                                                                 |
| Identity          | Backend-owned JWT                      | One issuer, one verifier, one secret. Removes the two-app split and the re-signing route. NextAuth removed. OAuth deferred.                                     |
| Voice/video       | Keep, harden, label experimental       | Feature stays visible; signaling becomes authorised; STUN-only limitation stated in README and UI.                                                              |
| Run path          | Docker Compose only                    | One command that works first time. Railway and Render removed.                                                                                                  |
| Execution         | Targeted restructure in ordered slices | Reuse services, DTOs, schema, most components. Rewrite auth, authorization, socket layer, frontend shell, test harness. App runnable after every slice.         |
| Git history       | Rewrite                                | Purge `backend/uploads/` and `backend/.env.test` from all commits with `git filter-repo`, then force-push `develop` and `main`.                                 |
| Dependency majors | Deferred                               | Bump Nest, Prisma, Next after tests are green, as a separate slice.                                                                                             |

## 4. Goals and non-goals

Goals: every security finding in section 2.1 closed; one authorization implementation shared by REST and WebSocket; one set of API and event types shared by both apps; tests that fail when behaviour breaks; CI that fails when tests fail; a README where every sentence is true; fresh clone to working chat in one command.

Non-goals for this pass: OAuth providers, ownership transfer, TURN relay, multi-instance realtime (Redis adapter), direct messages, message search, email verification, password reset, dependency major upgrades, mobile layout polish.

## 5. Target architecture

### 5.1 Repository layout

```
echo/
├── backend/            NestJS API (unchanged location)
├── frontend/           Next.js app (unchanged location)
├── shared/             @echo/shared: API types, socket events, constants
├── docs/               README assets, architecture.md, openapi.json, this spec
├── .github/workflows/  ci.yml, dependabot.yml
├── docker-compose.yml  db, api, web
├── .env.example        root env consumed by compose
├── package.json        workspaces, root scripts
└── package-lock.json   the only lockfile
```

Node 22 is the documented minimum, declared in `engines` and `.nvmrc`. ESLint 9 flat config with typescript-eslint, react, react-hooks, and `no-console` as an error outside the logger modules. Prettier, husky 9, lint-staged, and commitlint stay. Root scripts: `dev`, `build`, `lint`, `format`, `typecheck`, `test`, `test:e2e`, each fanning out to workspaces.

### 5.2 Runtime and configuration

`docker compose up` builds and starts three services with healthchecks: `db` (postgres 16 alpine, named volume), `api` (multi-stage Dockerfile, production build, non-root user, entrypoint runs `prisma migrate deploy` then conditional seed then `node dist/main.js`), `web` (multi-stage Dockerfile, `next build` standalone output, non-root user). Uploads live on a named volume mounted into `api`. `docker compose up db` gives a developer only the database for `npm run dev`.

Backend environment, validated at boot with Joi; the app refuses to start in production mode with placeholder values:

| Variable                                                  | Purpose                                                                  |
| --------------------------------------------------------- | ------------------------------------------------------------------------ |
| `NODE_ENV`                                                | development, test, production                                            |
| `PORT`                                                    | listen port, default 4000                                                |
| `DATABASE_URL`                                            | Postgres connection string                                               |
| `JWT_SECRET`                                              | signs access tokens                                                      |
| `JWT_REFRESH_SECRET`                                      | HMAC key for hashing refresh tokens at rest                              |
| `JWT_ACCESS_TTL`                                          | default 15m                                                              |
| `JWT_REFRESH_TTL`                                         | default 7d                                                               |
| `FRONTEND_URL`                                            | CORS origin and cookie site                                              |
| `STORAGE_PROVIDER`                                        | `local` (default) or `supabase`                                          |
| `UPLOADS_DIR`                                             | local provider root, default `./uploads`                                 |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET` | only when provider is supabase                                           |
| `SEED_DEMO`                                               | when true, seed demo users and content on start if the database is empty |
| `LOG_LEVEL`                                               | nest logger level                                                        |

Frontend environment: `NEXT_PUBLIC_API_URL` only, validated in one env module at startup. The socket connects to the same origin.

Root `.env.example` for compose: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `JWT_SECRET`, `JWT_REFRESH_SECRET`. Compose derives everything else.

### 5.3 Shared package

`@echo/shared` is built with `tsc` to `dist/` and consumed by both apps. It contains:

- `api/`: response interfaces for every resource (`UserSummary`, `UserProfile`, `Server`, `ServerWithChannels`, `Channel`, `ServerMember`, `Invite`, `Message`, `Attachment`, `Page<T>`), request body interfaces, and the `ApiError` shape.
- `events.ts`: socket event name constants and payload types for client-to-server and server-to-client events.
- `constants.ts`: `Role` enum and ordering, limits (message length, file size, files per message, username rules, edit window).

Backend DTO classes `implement` the request interfaces. Backend mappers return the response interfaces. Frontend imports both. Component-local type definitions are removed.

### 5.4 Backend: authentication

Tokens:

- Access token: JWT, HS256 with `JWT_SECRET`, TTL from `JWT_ACCESS_TTL`. Claims: `sub` (user id), `username`, `iss: "echo-api"`, `aud: "echo-web"`, `iat`, `exp`. Verified with issuer, audience, and expiry on every request and on socket handshake.
- Refresh token: 32 random bytes, base64url. Stored as HMAC-SHA256 (keyed by `JWT_REFRESH_SECRET`) in `refresh_tokens` with `userId`, `expiresAt`, `revokedAt`, `replacedByTokenId`. Delivered as cookie `echo_refresh`: httpOnly, `SameSite=Lax`, `Secure` in production, `Path=/api/auth`, `Max-Age` equal to the refresh TTL. Rotated on every refresh: old row revoked and linked to the new one. Presenting a revoked token revokes every token for that user and returns 401.

Endpoints (under `/api/auth`):

| Method | Path        | Auth              | Behaviour                                                                          |
| ------ | ----------- | ----------------- | ---------------------------------------------------------------------------------- |
| POST   | `/register` | public, throttled | Create user, return `{ user: UserProfile, accessToken }`, set refresh cookie. 201. |
| POST   | `/login`    | public, throttled | Validate username-or-email plus password. Same response. 200.                      |
| POST   | `/refresh`  | cookie            | Rotate refresh token, return `{ accessToken, user }`. 200.                         |
| POST   | `/logout`   | cookie            | Revoke refresh token, clear cookie. 204.                                           |
| GET    | `/me`       | bearer            | Return `UserProfile`.                                                              |

Validation: username 3 to 32 characters, `[a-z0-9_-]`, lowercased server-side; email lowercased; password 8 to 128 characters; display name 1 to 50 characters. Passwords hashed with bcrypt cost 12. Throttling via `@nestjs/throttler`: 10 requests per minute per IP on register, login, refresh, and username check.

Guard model: `JwtAuthGuard` registered as `APP_GUARD`. Routes opt out with `@Public()`. Public routes: health, register, login, refresh, username check, and static avatar and icon files. `@CurrentUser()` parameter decorator returns `AuthUser { id: string; username: string }`.

Serialisation: the `password` column is renamed `passwordHash`. Two mappers in `users/user.mapper.ts`: `toUserProfile()` (id, username, name, email, avatarUrl, createdAt) for `/auth/me` and `/users/me`; `toUserSummary()` (id, username, name, avatarUrl) everywhere else. List queries use Prisma `select` restricted to summary fields. A unit test asserts neither mapper output contains `passwordHash`.

Removed: `POST /users`, `GET /users/:email`, `PATCH /users/:email`, `DELETE /users/:email`, `POST /users/:id/avatar`, `GET /api/protected`, the `isAdmin` column.

### 5.5 Backend: authorization

`RolesGuard`, its route-path sniffing, and the `@Roles` decorator are deleted. One `AccessService` in `common/access/` holds all authorization decisions and is injected into controllers and the gateway:

```
requireServerMember(userId, serverId): Promise<ServerMember>
requireServerRole(userId, serverId, minimum: Role): Promise<ServerMember>
requireChannelAccess(userId, channelId): Promise<{ channel; membership }>
requireChannelManage(userId, channelId): Promise<{ channel; membership }>
canManageMessage(userId, message): Promise<boolean>
```

Role order: `OWNER > ADMIN > MEMBER`. `requireServerRole(..., 'ADMIN')` passes for admin and owner. `server.ownerId` is the source of truth for ownership and always has a matching OWNER membership row, created in the same transaction. A missing resource throws 404. An existing resource the caller cannot access throws 403.

Authorization matrix:

| Action                                                                                                                      | Requirement                                                             |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| View server, list members, list channels, read and post in public channel                                                   | server member                                                           |
| Read and post in private channel                                                                                            | server member and channel member                                        |
| Create, edit, delete channel; manage channel members; create and revoke server or channel invites; edit server; upload icon | admin or owner                                                          |
| Kick member                                                                                                                 | admin or owner, target role strictly lower than caller, never the owner |
| Change member role, delete server                                                                                           | owner                                                                   |
| Leave server                                                                                                                | member or admin; owner receives 400                                     |
| Edit own message                                                                                                            | author, within 15 minutes, not deleted                                  |
| Delete message                                                                                                              | author, or admin or owner of the server                                 |
| Accept server invite                                                                                                        | any authenticated user not already a member                             |
| Accept channel invite                                                                                                       | authenticated server member not already a channel member                |

### 5.6 Backend: data model changes

New migrations only. Applied migrations are never edited.

- `User`: `password` renamed `passwordHash`; `isAdmin` dropped; `updatedAt` added.
- `Server`: `updatedAt` added.
- `Channel`: `type` dropped; `updatedAt` added; index on `serverId`.
- `Message`: index on `(channelId, createdAt)`; `isDeleted` and `editedAt` stay.
- `Attachment`: index on `messageId`.
- `ServerInvite` and `ChannelInvite`: aligned to `code`, `createdById`, `expiresAt`, `maxUses` nullable meaning unlimited, `usesCount`.
- `RefreshToken`: new table as described in 5.4.
- All tables mapped to snake_case names.

### 5.7 Backend: REST API surface

Global prefix `/api`. Health at `/health` outside the prefix. Swagger UI at `/api/docs` in non-production, spec exported to `docs/openapi.json`.

| Method | Path                              | Access            | Notes                                                                                      |
| ------ | --------------------------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| GET    | `/health`                         | public            | Runs `SELECT 1`; 503 when the database is unreachable                                      |
| GET    | `/users/check-username/:username` | public, throttled | `{ available }`                                                                            |
| GET    | `/users/me`                       | bearer            | `UserProfile`                                                                              |
| PATCH  | `/users/me`                       | bearer            | name, username                                                                             |
| DELETE | `/users/me`                       | bearer            | 204; cascades                                                                              |
| POST   | `/users/me/avatar`                | bearer            | multipart, image only, 5 MB                                                                |
| POST   | `/servers`                        | bearer            | creates server and owner membership                                                        |
| GET    | `/servers`                        | bearer            | caller's servers, each with accessible `channels`                                          |
| GET    | `/servers/:id`                    | member            |                                                                                            |
| PATCH  | `/servers/:id`                    | admin             | name, description                                                                          |
| DELETE | `/servers/:id`                    | owner             | 204                                                                                        |
| POST   | `/servers/:id/icon`               | admin             | multipart image                                                                            |
| GET    | `/servers/:id/members`            | member            | `ServerMember[]` with `UserSummary`                                                        |
| PATCH  | `/servers/:id/members/:userId`    | owner             | `{ role }`, not the owner                                                                  |
| DELETE | `/servers/:id/members/:userId`    | admin             | kick, hierarchy enforced                                                                   |
| DELETE | `/servers/:id/members/me`         | member            | leave; owner gets 400                                                                      |
| POST   | `/servers/:id/invites`            | admin             | `{ expiresAt?, maxUses? }`                                                                 |
| GET    | `/servers/:id/invites`            | admin             |                                                                                            |
| DELETE | `/servers/:id/invites/:code`      | admin             |                                                                                            |
| POST   | `/servers/:id/channels`           | admin             | name, description, isPublic, voiceEnabled, videoEnabled                                    |
| GET    | `/servers/:id/channels`           | member            | accessible channels only                                                                   |
| GET    | `/channels/:id`                   | channel access    |                                                                                            |
| PATCH  | `/channels/:id`                   | manage            |                                                                                            |
| DELETE | `/channels/:id`                   | manage            | 204                                                                                        |
| GET    | `/channels/:id/members`           | channel access    | private channels only                                                                      |
| POST   | `/channels/:id/members`           | manage            | `{ userId }`, must be server member                                                        |
| DELETE | `/channels/:id/members/:userId`   | manage, or self   |                                                                                            |
| POST   | `/channels/:id/invites`           | manage            |                                                                                            |
| GET    | `/channels/:id/invites`           | manage            |                                                                                            |
| DELETE | `/channels/:id/invites/:code`     | manage            |                                                                                            |
| GET    | `/invites/:code`                  | bearer            | resolves server or channel invite; preview with validity                                   |
| POST   | `/invites/:code/accept`           | bearer            | joins; channel invite requires server membership                                           |
| GET    | `/channels/:id/messages`          | channel access    | `?limit=50&before=<messageId>`; returns `Page<Message>` oldest to newest with `nextCursor` |
| POST   | `/channels/:id/messages`          | channel access    | multipart: `content` plus up to 5 files, 10 MB each; created atomically; one broadcast     |
| PATCH  | `/messages/:id`                   | author, 15 min    | `{ content }`                                                                              |
| DELETE | `/messages/:id`                   | canManageMessage  | soft delete: `isDeleted: true`, `content: ""`, files removed                               |
| GET    | `/attachments/:id`                | channel access    | streams the file or redirects to a signed URL                                              |

Pagination cursor: the `id` of the oldest message returned. The server resolves it to `(createdAt, id)` for keyset comparison.

Error body from the global filter: `{ statusCode, error, message, details? }`. Prisma `P2002` maps to 409, `P2025` to 404, `P2003` to 400. Validation errors put field messages in `details`. Stack traces never leave the process.

### 5.8 Backend: realtime

Handshake: access token in `handshake.auth.token` only. Verified by the same JWT service. `socket.data.user` is `AuthUser`. Failure emits `connect_error` with code `UNAUTHORIZED`.

Rooms: `user:<id>` joined at connect; `server:<id>` joined at connect for every server the user belongs to and updated on join or leave; `channel:<id>` joined via `channel:join` after `requireChannelAccess`; `voice:<channelId>` joined via `voice:join`.

Client to server events:

| Event           | Payload                                                | Rule                                                                                    |
| --------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `channel:join`  | `{ channelId }`                                        | requireChannelAccess                                                                    |
| `channel:leave` | `{ channelId }`                                        |                                                                                         |
| `typing:start`  | `{ channelId }`                                        | requireChannelAccess; server-side expiry 5 s                                            |
| `typing:stop`   | `{ channelId }`                                        |                                                                                         |
| `voice:join`    | `{ channelId }`                                        | requireChannelAccess and `voiceEnabled`; returns current participants                   |
| `voice:leave`   | `{ channelId }`                                        |                                                                                         |
| `voice:signal`  | `{ channelId, to, kind: offer, answer, ice, payload }` | forwarded only when sender and `to` are both current participants of that voice channel |

Server to client events: `message:new`, `message:updated`, `message:deleted`, `typing`, `presence:snapshot`, `presence`, `server:updated`, `channel:created`, `channel:updated`, `channel:deleted`, `member:joined`, `member:left`, `member:role`, `voice:participant-joined`, `voice:participant-left`, `voice:signal`. Payload types live in `@echo/shared`.

Writes never happen over the socket. Domain services call a `RealtimeEvents` helper after a successful write, which emits to the right room. The gateway contains no persistence logic.

Presence: `Map<userId, Set<socketId>>`. Online when the first socket connects; offline 5 seconds after the last disconnects if none reconnected. Broadcast only to `server:<id>` rooms the user is a member of. On connect the client receives `presence:snapshot` for members of its servers. The `away` state is removed.

Files: `realtime/realtime.gateway.ts` (connect, auth, rooms), `realtime/presence.service.ts`, `realtime/typing.service.ts`, `realtime/voice.service.ts`, `realtime/realtime.events.ts`. Each under 200 lines. In-memory state is single-instance by design and documented; the Socket.IO Redis adapter is the named scaling path.

### 5.9 Backend: storage, logging, health

`StorageProvider` interface: `put(folder, file) -> { key, size, mimeType }`, `delete(key)`, `streamOrRedirect(key, res)`. `LocalDiskProvider` is the default. `SupabaseProvider` is kept behind the same interface and selected by `STORAGE_PROVIDER`. Multer enforces size limits before buffering. MIME type is detected from magic bytes with the `file-type` package; the client header is ignored. Avatars and server icons are public static files under `/uploads/avatars` and `/uploads/icons`. Message attachments are only reachable through `GET /api/attachments/:id`.

Logging: Nest `Logger` only. A request logger records method, path, status, duration, and user ID. Never headers or tokens. `console.*` is an ESLint error.

### 5.10 Frontend

Routing:

```
app/
├── layout.tsx                 server component, metadata, fonts, Providers
├── (marketing)/
│   ├── page.tsx               landing
│   ├── signin/page.tsx
│   └── signup/page.tsx
└── (app)/
    ├── layout.tsx             RequireAuth boundary + Sidebar + SocketProvider
    ├── servers/page.tsx
    ├── servers/[serverId]/page.tsx
    ├── servers/[serverId]/settings/page.tsx
    ├── channels/[channelId]/page.tsx
    ├── channels/[channelId]/settings/page.tsx
    ├── channels/[channelId]/voice/page.tsx
    ├── join/[code]/page.tsx
    └── profile/page.tsx
```

`RequireAuth` renders a skeleton while the auth provider bootstraps and redirects to `/signin?next=<path>` when unauthenticated. There are no `app/api` routes.

Auth client (`lib/auth/`): `AuthProvider` holds `accessToken` in memory and `user`. On mount it calls `POST /api/auth/refresh` once. Exposes `login`, `register`, `logout`. `lib/api/client.ts` attaches the bearer header, and on 401 performs one refresh-and-retry behind a shared promise so concurrent requests trigger a single refresh. A failed refresh clears state and redirects.

Data layer: TanStack Query. Query keys and hooks in `lib/queries/`: `useServers`, `useServer`, `useChannel`, `useMessages` (infinite, cursor), `useServerMembers`, `useChannelMembers`, `useInvites`, `useProfile`. Mutations in the same modules. `lib/realtime/cache.ts` maps each socket event to a `queryClient.setQueryData` update; this is the only place realtime events touch server state.

Socket: `SocketProvider` in the app layout creates one connection when an access token exists and reconnects with a new token after refresh. `useSocketEvent(name, handler)` subscribes with cleanup. A Zustand store `lib/realtime/store.ts` holds presence by user, typing users by channel, and voice participants by channel.

Voice: `useVoiceChannel` rewritten on the shared socket with one `voice:signal` event, a `Map<userId, RTCPeerConnection>`, STUN-only ICE config from a constant, and full cleanup on unmount. The voice view shows a banner: experimental, peer-to-peer, may not connect across networks.

Components kept and repaired: create-server and create-channel dialogs, server and channel invite dialogs, invite-members dialog, message item (duplicate timer effect removed), attachment display and input (stale closure fixed), member list, presence badge, typing indicator, voice view, avatar upload, server card, sidebar (rewritten on `useServers`), and the `ui/` primitives with lowercase filenames. Components removed: channel settings dialog, custom confirm dialog, connection banner, page transition, navigation loader, auth guard, sample component. The channel client splits into `channel-header`, `message-list`, `message-composer`, `member-panel`. The caller's role is read from the members query.

Landing: hero, four feature cards describing shipped features, footer with repository link. Signin and signup keep the current design without OAuth buttons, remember-me, or forgot-password. Username availability check moves into `useUsernameAvailability` with proper debouncing.

Rendering model: marketing pages are static server components; app pages are client-rendered behind the auth boundary because the access token is held in memory. Documented in `docs/architecture.md`.

## 6. Testing strategy

Backend unit tests (`*.spec.ts` beside source, mocked Prisma): `AccessService` every branch; token service sign, verify, wrong issuer, wrong audience, expired; refresh rotation and reuse revocation; mappers exclude `passwordHash`; invite code generation; storage provider selection; exception filter mapping; presence, typing, voice services.

Backend integration tests (`test/**/*.e2e.spec.ts`, supertest, real Postgres): every route in 5.7 and every event in 5.8, positive and negative, exact status codes. Jest `globalSetup` creates one Postgres schema per worker (`test_w<n>`), runs `prisma migrate deploy` into it, and sets `DATABASE_URL` with `?schema=` for that worker. Suites run in parallel. `beforeEach` truncates the worker's tables through a `resetDb()` helper. Factories in `test/factories/`: `createUser`, `loginAs`, `createServer`, `createChannel`, `connectSocket`. Coverage threshold 80 percent lines on `backend/src`, enforced.

Frontend tests (Vitest, Testing Library, MSW): `AuthProvider` bootstrap and logout; `client.ts` single refresh on concurrent 401s; `cache.ts` reducers for each event; `message-composer`; `message-item` edit window and tombstone; `attachment-input` multi-file; `presence-badge`.

Playwright (`frontend/e2e/`, against the Compose stack): two browser contexts register; A creates a server and invite; B accepts; A sends a message and B sees it live; A edits and B sees the edit; A deletes and B sees the tombstone; B cannot open a private channel A created.

## 7. CI

`.github/workflows/ci.yml` on pull requests and pushes to `main` and `develop`:

1. `lint`: `npm ci`, `npm run lint`, `npm run format:check`, `npm run typecheck`.
2. `test-backend`: Postgres service container, `prisma generate`, `npm -w backend test` with coverage upload as artifact.
3. `test-frontend`: `npm -w frontend test`.
4. `build`: `docker compose build`.
5. `e2e`: `docker compose up -d`, wait for health, `npm -w frontend run test:e2e`, upload traces on failure.

No step is allowed to swallow a failure. `dependabot.yml` for npm and github-actions, monthly. README recommends branch protection on `main` requiring all five jobs.

## 8. Documentation

- `README.md`: rewritten. What Echo is; two real screenshots captured from the running app; feature list matching shipped behaviour; mermaid architecture diagram; quick start with Compose and demo credentials; local development; env reference; API reference link; testing; project structure; roadmap; license.
- `docs/architecture.md`: auth sequence diagram, room model, authorization matrix, storage, rendering model, known limitations.
- `docs/openapi.json`: exported from Swagger on build.
- `CONTRIBUTING.md`: conventional commits, running tests, PR expectations.
- Demo seed: two users (`alice`, `bob`) with a documented demo password, one server, a public and a private channel, a few messages. Created only when `SEED_DEMO=true` and the users table is empty.

## 9. Deletions

Slice 1, from the tree and, for the first line, from history:

- `backend/uploads/**`, `backend/.env.test`
- `.next/`, `backend/prisma/prisma/dev.db`, `backend/test/*.js`, `backend/test/*.js.map`, `frontend/tsconfig.tsbuildinfo`, `frontend/build-output.txt`, `backend/tmp/`
- `backend/prisma/schema.postgres.prisma`, `backend/prisma/prepare-postgres.js`, `backend/prisma/prepare-postgres.mjs`, `backend/prisma/scripts/`, `backend/scripts/` (all)
- `frontend/scripts/`, `frontend/app/SampleComponent.tsx`, `frontend/e2e/chat.spec.ts`, `frontend/package-lock.json`
- `tools/`, `.huskyrc.json`, `docs/OAUTH.md`, `RAILWAY.md`, `RAILWAY_SETUP_GUIDE.md`, `render.yaml`, `infra/` (compose moves to root)
- Dependencies: `@shadcn/ui`, `rimraf`, root `tailwindcss`, `postcss`, `autoprefixer`

Slice 2, when backend-owned auth and the new shell replace them:

- `backend/src/protected.controller.ts`
- `frontend/app/api/`, `frontend/app/debug-token/`, `frontend/app/force-reauth/`, `frontend/app/login/`, `frontend/components/AuthGuard.tsx`, `frontend/components/PageTransition.tsx`, `frontend/components/NavigationLoader.tsx`, `frontend/components/ConnectionBanner.tsx`
- Dependencies: `next-auth`, frontend `jsonwebtoken`, `framer-motion`, `react-icons`

Slices 3 and 4, when their replacements land: `frontend/app/channels/page.tsx`, `frontend/components/ChannelSettings.tsx`, `frontend/components/ConfirmDialog.tsx`.

Backend `passport` and `joi` stay.

## 10. Delivery plan

Each slice ends with `npm run lint`, `npm run typecheck`, `npm test` green and `docker compose up` producing a working app. Work is committed on `develop` in conventional commits. Nothing is pushed until Bright says so.

| Slice | Scope                                                                                                                                                                                                                                                                                                                                                                                      | Exit criteria                                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| 1     | History rewrite and force-push. Slice 1 deletions from section 9. Node 22, ESLint 9, single lockfile, root scripts. Root compose with multi-stage Dockerfiles. Minimal CI: lint, typecheck, backend tests on a Postgres service, no swallowed failures.                                                                                                                                    | Fresh clone installs and builds. CI runs and can fail. Existing app still starts and signs in.                        |
| 2     | Slice 2 deletions from section 9. `@echo/shared`. Migrations from 5.6. Config validation, exception filter, logger, `APP_GUARD`, `@Public`, `@CurrentUser`, `AccessService` with unit tests, user mappers. Auth module from 5.4 with integration tests. Frontend `AuthProvider`, `client.ts`, signin, signup, `RequireAuth`, marketing and app route groups, server-component root layout. | Register, login, refresh, logout work end to end in the browser. No `passwordHash` in any response. NextAuth removed. |
| 3     | Servers, members, invites, channels API from 5.7. TanStack Query hooks. Sidebar, servers pages, server and channel settings, join page.                                                                                                                                                                                                                                                    | Create server, invite, accept, manage members and channels through the UI. RolesGuard deleted.                        |
| 4     | Messages, attachments, storage provider, authenticated attachment route, cursor pagination. Channel page split into four components.                                                                                                                                                                                                                                                       | Send text and files, paginate upward, edit within window, delete to tombstone, private files require access.          |
| 5     | Gateway split, rooms, presence, typing, `RealtimeEvents`, socket-driven cache updates, `SocketProvider`, Zustand store.                                                                                                                                                                                                                                                                    | Two browsers see messages, typing, and presence live; presence scoped to shared servers.                              |
| 6     | Voice: authorised relay, single signal event, `useVoiceChannel` rewrite, experimental banner.                                                                                                                                                                                                                                                                                              | Two browsers on one machine complete a call; relay rejects non-participants in tests.                                 |
| 7     | Per-worker test schemas, factories, coverage threshold, frontend tests, Playwright suite, full five-job CI, Swagger and exported spec, `architecture.md`, `CONTRIBUTING.md`, README with screenshots. Pull request `develop` to `main`.                                                                                                                                                    | CI green on the PR. README accurate. Definition of done met.                                                          |

## 11. Risks

- History rewrite invalidates every existing clone and open PR. Mitigation: done first, communicated in the commit message and README, both branches force-pushed together.
- Per-worker schema setup adds Jest configuration complexity. Mitigation: isolated in `test/global-setup.ts` and `test/reset-db.ts`, documented in `CONTRIBUTING.md`.
- Multipart message creation with files and a single broadcast must stay atomic. Mitigation: write files first, create rows in one transaction, delete files on transaction failure.
- WebRTC still fails across many NATs without TURN. Mitigation: stated in UI and README; TURN on roadmap.
- Deferred dependency majors. Mitigation: listed in roadmap; tests from slice 7 make the later bump safe.

## 12. Roadmap after this pass

OAuth (Google, GitHub) via backend Passport strategies; server ownership transfer; TURN relay via coturn in Compose; Socket.IO Redis adapter; message search; direct messages; email verification and password reset; dependency major upgrades (NestJS 11, Prisma 6, Next 16, React 19); mobile layout.

## 13. Definition of done

- Fresh clone, `docker compose up`, open the web URL, sign in as a seeded user, chat live between two browsers including a file attachment.
- `npm ci && npm test` green locally with no external setup beyond `docker compose up db`.
- CI green on the pull request with all five jobs.
- No endpoint returns a password hash. No route is reachable without the guard unless marked public. Private channel content is unreachable to non-members over REST, WebSocket, and file URL.
- Every claim in the README is verifiable by running the project.
