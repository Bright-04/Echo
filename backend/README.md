# Backend (Bootstrap)

This is a minimal NestJS-compatible bootstrap for the Echo backend used for development.

Purpose:

- Provide a small HTTP API with a `/health` endpoint and a protected `/api/protected` route.
- Verify JWTs signed with `NEXTAUTH_SECRET` (same secret as NextAuth on frontend).

How to run:

1. Install dependencies: `cd backend && npm install`
2. Configure environment variables (see below)
3. Run database migrations: `npm run prisma:prepare:postgres && npx prisma migrate dev`
4. Run dev server: `npm run dev` (listens on port 4000 by default)

## Environment Variables

Required environment variables (see `../infra/.env.example` for full list):

- `DATABASE_URL` - PostgreSQL connection string (e.g., `postgresql://user:pass@localhost:5432/echo?schema=public`)
- `NEXTAUTH_SECRET` - Secret key for JWT signing (generate with `openssl rand -base64 32`)
- `PORT` - Server port (default: 4000)

Optional for OAuth:

- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` - For Google OAuth
- `GITHUB_ID` and `GITHUB_SECRET` - For GitHub OAuth

## API Endpoints & RBAC

All endpoints require JWT authentication via `Authorization: Bearer <token>` header.

**Server Management:**

- `POST /servers` - Create new server (authenticated users; creator becomes OWNER)
- `GET /servers` - List all servers (authenticated users)
- `GET /servers/:id` - Get server details (authenticated users)
- `DELETE /servers/:id` - Delete server (requires OWNER role)

**Channel Management:**

- `POST /channels` - Create channel (requires OWNER or ADMIN role in the server)
- `GET /channels` - List all channels (authenticated users)
- `GET /channels?serverId=xxx` - List channels in a server (authenticated users)
- `GET /channels/:id` - Get channel details (authenticated users)
- `DELETE /channels/:id` - Delete channel (requires OWNER or ADMIN role)

**Server Invite Management:**

- `POST /invites/servers/:serverId` - Create invite code (requires OWNER or ADMIN role)
  - Body: `{ expiresAt?: string, maxUses?: number }`
  - Returns: `{ id, code, serverId, createdById, expiresAt, maxUses, usesCount, createdAt }`
- `GET /invites/:code` - Get invite details (authenticated users)
  - Returns invite info with server name and creator details
- `POST /invites/:code/join` - Join server via invite code (authenticated users)
  - Returns created ServerMember record with MEMBER role
  - Increments invite usage count
- `DELETE /invites/:code` - Revoke/delete invite (requires OWNER or ADMIN role)
- `GET /invites/servers/:serverId/list` - List all invites for a server (requires OWNER or ADMIN role)

**Roles:**

- `OWNER` - Full control over server (delete server, manage channels, manage members)
- `ADMIN` - Manage channels and members (cannot delete server)
- `MEMBER` - Read-only access (view channels and messages)

Notes:

- Server creator is automatically assigned OWNER role via ServerMember table
- Role checks are enforced by `RolesGuard` which queries the `ServerMember` table
- All endpoints use `AuthGuard('jwt')` for authentication and `RolesGuard` for authorization

## Testing

The backend includes comprehensive test coverage for RBAC:

**Unit Tests:**

- `test/roles.guard.spec.ts` - Unit tests for RolesGuard logic in isolation (10 tests)
- Tests role checks, server context extraction, authentication validation without HTTP layer

**E2E Tests:**

- `test/rbac.e2e.spec.ts` - Full RBAC workflow tests (11 tests)
- `test/rbac-403.e2e.spec.ts` - Explicit 403 Forbidden response tests (14 tests)
- `test/invites.e2e.spec.ts` - Server invite/join workflow tests (20 tests)
- Tests enforce role hierarchy, permission checks, 401 vs 403 distinction, invite expiration, and usage limits

**Run tests:**

```bash
# All tests
npm test

# Specific test suite
npx jest test/roles.guard.spec.ts
npx jest test/rbac-403.e2e.spec.ts

# With coverage
npm run test:cov
```

**Test Environment:**

- Unit tests: Can run in test mode with mocked PrismaService
- E2E tests: Require PostgreSQL database (see `DATABASE_URL` in `.env`)
- RBAC enforcement: Bypassed in test mode for legacy tests; explicitly enabled in 403 tests via `NODE_ENV=production`

Typed config (example)

You can inject the typed configuration produced by `src/config/configuration.ts` using Nest's `@Inject` and `ConfigType`.

```ts
import { Inject } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { configuration } from './src/config/configuration';

export class ExampleService {
  constructor(@Inject(configuration.KEY) private appConfig: ConfigType<typeof configuration>) {}

  getSecret() {
    return this.appConfig.nextAuthSecret; // typed access
  }
}
```

This pattern uses the `registerAs` factory and `ConfigModule.forFeature(configuration)` so the injected object is type-safe and validated at startup.
