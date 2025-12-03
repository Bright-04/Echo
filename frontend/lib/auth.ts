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
        console.log('[NextAuth] Credentials authorize called with:', credentials?.email);

        if (!credentials || !credentials.email) {
          console.log('[NextAuth] No credentials provided');
          return null;
        }

        const backend =
          process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

        console.log('[NextAuth] Using backend URL:', backend);

        try {
          // Try to find existing user
          const getRes = await fetch(`${backend}/users/${encodeURIComponent(credentials.email)}`);
          console.log('[NextAuth] GET user response:', getRes.status);

          if (getRes.ok) {
            const user = await getRes.json();
            console.log('[NextAuth] Found existing user:', { id: user.id, email: user.email });
            return { id: user.id, email: user.email, name: user.name };
          }

          // If not found, create a lightweight user record (dev flow)
          if (getRes.status === 404) {
            console.log('[NextAuth] User not found, creating new user...');
            const createRes = await fetch(`${backend}/users`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: credentials.email, name: undefined }),
            });
            console.log('[NextAuth] Create user response:', createRes.status);

            if (createRes.ok) {
              const created = await createRes.json();
              console.log('[NextAuth] Created new user:', { id: created.id, email: created.email });
              return { id: created.id, email: created.email, name: created.name };
            } else {
              const errorText = await createRes.text();
              console.error('[NextAuth] Failed to create user:', errorText);
            }
          }
        } catch (err) {
          // eslint-disable-next-line no-console
          console.error('[NextAuth] Credentials authorize error:', err);
        }

        console.log('[NextAuth] Authorization failed, returning null');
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
      async jwt({ token, user, account }): Promise<JWT> {
        console.log(
          '[NextAuth JWT] Callback called. User present:',
          !!user,
          'Account:',
          account?.provider,
        );

        // Attach basic user info to the token on first sign in
        if (user) {
          console.log('[NextAuth JWT] Storing user data. ID:', user.id, 'Email:', user.email);

          // For OAuth providers, ensure user exists in backend database
          if (account && (account.provider === 'google' || account.provider === 'github')) {
            console.log(
              '[NextAuth JWT] OAuth sign-in detected, ensuring user exists in backend...',
            );
            const backend =
              process.env.BACKEND_URL ||
              process.env.NEXT_PUBLIC_BACKEND_URL ||
              'http://localhost:4000';

            try {
              // Create or get existing user
              const createRes = await fetch(`${backend}/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  email: user.email,
                  name: user.name,
                  avatarUrl: user.image,
                }),
              });

              if (createRes.ok) {
                const backendUser = await createRes.json();
                console.log('[NextAuth JWT] Backend user created/found:', backendUser.id);
                // Use backend user ID for consistency
                user.id = backendUser.id;
              } else {
                console.error(
                  '[NextAuth JWT] Failed to create/get backend user:',
                  createRes.status,
                );
              }
            } catch (err) {
              console.error('[NextAuth JWT] Error creating backend user:', err);
            }
          }

          // CRITICAL: Store user.id in token.sub for backend JWT validation
          token.sub = user.id;
          token.email = user.email ?? token.email;
          token.name = user.name ?? token.name;

          const t = token as JWT & { user?: { name?: string; email?: string; image?: string } };
          t.user = {
            name: user.name ?? undefined,
            email: user.email ?? undefined,
            image: user.image ?? undefined,
          };

          console.log('[NextAuth JWT] Token created with sub:', token.sub);
          return t;
        }

        console.log('[NextAuth JWT] No user, returning existing token. Sub:', token.sub);
        return token;
      },
      async session({ session, token }): Promise<Session> {
        console.log('[NextAuth Session] Callback called. Token sub:', token.sub);

        // Merge token.user into session.user for easy access on the client
        const t = token as JWT & { user?: { name?: string; email?: string; image?: string } };
        if (t.user) {
          session.user = { ...(session.user ?? {}), ...t.user } as Session['user'];
          console.log('[NextAuth Session] Session user set:', session.user?.email);
        }
        return session;
      },
    },
  };

  return options;
}
