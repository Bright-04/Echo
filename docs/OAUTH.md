# OAuth Setup for Frontend (Google & GitHub)

This short guide explains how to register OAuth apps for Google and GitHub and the exact callback URLs required by NextAuth in local development.

## Create `frontend/.env.local`

Copy from `frontend/.env.example` and fill the values:

```env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-long-random-secret
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GITHUB_ID=...
GITHUB_SECRET=...
```

## Google (OAuth 2.0 Client ID)

- Console: [Google Cloud Console - Credentials](https://console.cloud.google.com/apis/credentials)
- Create Credentials → OAuth client ID → Web application
- Authorized JavaScript origins:
  - `http://localhost:3000`
- Authorized redirect URIs (exact):
  - `http://localhost:3000/api/auth/callback/google`
- Scopes: `openid email profile` (NextAuth uses them by default)

## GitHub (OAuth App)

- Settings → Developer settings → OAuth Apps → New OAuth App
- Homepage URL:
  - `http://localhost:3000`
- Authorization callback URL (exact):
  - `http://localhost:3000/api/auth/callback/github`
- Scopes: `read:user user:email` (NextAuth requests email/profile automatically)

## Notes & Troubleshooting

- `NEXTAUTH_URL` must match the origin you use in the browser (including http/https and port).
- `NEXTAUTH_SECRET` should be a long random string (e.g. `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`).
- NextAuth callback endpoints are managed automatically at `/api/auth/*`. Use the exact callback URLs above when registering providers.
- If you run the frontend on a different port or behind a proxy, update `NEXTAUTH_URL` and the provider settings accordingly.
- For production, store secrets in a secure secret store (Vercel env, Railway secrets, etc.) and do not commit `.env.local`.

## Optional next steps

- Persist users/sessions: add a database and the Prisma adapter (`@next-auth/prisma-adapter`) and set `DATABASE_URL` in `.env.local`.
- Customize session claims or redirect behavior in `frontend/lib/auth.ts`.

---

Keep this file as a quick reference for local OAuth setup.
