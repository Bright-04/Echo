/**
 * Auth helper for NextAuth options
 *
 * Purpose: centralize provider setup and basic callbacks. This module
 * throws a clear error when required environment variables are missing.
 *
 * Public API:
 * - `getAuthOptions(): Record<string, any>` — returns a NextAuth options object.
 */

import type { NextAuthOptions } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import type { Session } from 'next-auth';

type Credentials = { email?: string; password?: string };

export function getAuthOptions(): NextAuthOptions {
  const { NEXTAUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GITHUB_ID, GITHUB_SECRET } =
    process.env;

  // Only require the core secret. OAuth provider env vars are optional so
  // the app can run in development without Google/Github configured.
  if (!NEXTAUTH_SECRET) {
    throw new Error('NextAuth configuration error — missing env var: NEXTAUTH_SECRET');
  }

  // Lazy require providers to keep this file safe for some tooling that
  // may evaluate it in environments without Node resolution for ESM.
  // NextAuth exposes providers as default exports.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const GoogleProvider = require('next-auth/providers/google').default;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const GithubProvider = require('next-auth/providers/github').default;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const CredentialsProvider = require('next-auth/providers/credentials').default;

  const providers: NonNullable<NextAuthOptions['providers']> = [];

  // Always enable CredentialsProvider for local/dev username/email sign-in
  providers.push(
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'text', placeholder: 'you@example.com' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials?: Credentials) {
        if (!credentials || !credentials.email) return null;
        const backend =
          process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

        try {
          // Try to find existing user
          const getRes = await fetch(`${backend}/users/${encodeURIComponent(credentials.email)}`);
          if (getRes.ok) {
            const user = await getRes.json();
            return { id: user.id, email: user.email, name: user.name };
          }

          // If not found, create a lightweight user record (dev flow)
          if (getRes.status === 404) {
            const createRes = await fetch(`${backend}/users`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: credentials.email, name: undefined }),
            });
            if (createRes.ok) {
              const created = await createRes.json();
              return { id: created.id, email: created.email, name: created.name };
            }
          }
        } catch (err) {
          // eslint-disable-next-line no-console
          console.error('Credentials authorize error', err);
        }

        return null;
      },
    }),
  );

  // Add OAuth providers only when their env vars are present
  if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
    providers.push(
      GoogleProvider({ clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET }),
    );
  }
  if (GITHUB_ID && GITHUB_SECRET) {
    providers.push(GithubProvider({ clientId: GITHUB_ID, clientSecret: GITHUB_SECRET }));
  }

  const options: NextAuthOptions = {
    providers,
    secret: NEXTAUTH_SECRET,
    session: { strategy: 'jwt' },
    callbacks: {
      async jwt({ token, user }): Promise<JWT> {
        // Attach basic user info to the token on first sign in
        if (user) {
          const t = token as JWT & { user?: { name?: string; email?: string; image?: string } };
          t.user = {
            name: user.name ?? undefined,
            email: user.email ?? undefined,
            image: user.image ?? undefined,
          };
          return t;
        }
        return token;
      },
      async session({ session, token }): Promise<Session> {
        // Merge token.user into session.user for easy access on the client
        const t = token as JWT & { user?: { name?: string; email?: string; image?: string } };
        if (t.user) {
          session.user = { ...(session.user ?? {}), ...t.user } as Session['user'];
        }
        return session;
      },
    },
  };

  return options;
}
