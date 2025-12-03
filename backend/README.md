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

Notes:

- This is intentionally small: expand into a full NestJS project when ready.
- The JWT middleware is a simple express-style verifier. For production use, integrate proper guards and role checks.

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
