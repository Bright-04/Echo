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

export function getAuthOptions(): NextAuthOptions {
  const { NEXTAUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GITHUB_ID, GITHUB_SECRET } =
    process.env;

  const missing: string[] = [];
  if (!NEXTAUTH_SECRET) missing.push('NEXTAUTH_SECRET');
  if (!GOOGLE_CLIENT_ID) missing.push('GOOGLE_CLIENT_ID');
  if (!GOOGLE_CLIENT_SECRET) missing.push('GOOGLE_CLIENT_SECRET');
  if (!GITHUB_ID) missing.push('GITHUB_ID');
  if (!GITHUB_SECRET) missing.push('GITHUB_SECRET');

  if (missing.length) {
    throw new Error(`NextAuth configuration error — missing env vars: ${missing.join(', ')}`);
  }

  // Lazy require providers to keep this file safe for some tooling that
  // may evaluate it in environments without Node resolution for ESM.
  // NextAuth exposes providers as default exports.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const GoogleProvider = require('next-auth/providers/google').default;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const GithubProvider = require('next-auth/providers/github').default;

  const options: NextAuthOptions = {
    providers: [
      GoogleProvider({ clientId: GOOGLE_CLIENT_ID!, clientSecret: GOOGLE_CLIENT_SECRET! }),
      GithubProvider({ clientId: GITHUB_ID!, clientSecret: GITHUB_SECRET! }),
    ],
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
