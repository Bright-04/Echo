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
