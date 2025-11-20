# Backend (Bootstrap)

This is a minimal NestJS-compatible bootstrap for the Echo backend used for development.

Purpose:

- Provide a small HTTP API with a `/health` endpoint and a protected `/api/protected` route.
- Verify JWTs signed with `NEXTAUTH_SECRET` (same secret as NextAuth on frontend).

How to run:

1. Install dependencies: `cd backend && npm install`
2. Set `NEXTAUTH_SECRET` in environment or `.env` file.
3. Run dev server: `npm run dev` (lists on port 4000 by default)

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
