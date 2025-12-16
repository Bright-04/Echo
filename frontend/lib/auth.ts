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
        username: { label: 'Username or Email', type: 'text', placeholder: 'admin' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials?: Record<string, string>) {
        console.log('[NextAuth] Credentials authorize called with:', credentials?.username);

        if (!credentials || !credentials.username || !credentials.password) {
          console.log('[NextAuth] No credentials provided');
          return null;
        }

        const backend =
          process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

        console.log('[NextAuth] Using backend URL:', backend);

        try {
          // Call backend auth endpoint to validate credentials
          const authRes = await fetch(`${backend}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: credentials.username,
              password: credentials.password,
            }),
          });

          console.log('[NextAuth] Auth response:', authRes.status);

          if (authRes.ok) {
            const user = await authRes.json();
            console.log('[NextAuth] Authentication successful:', {
              id: user.id,
              email: user.email,
              username: user.username,
            });
            return {
              id: user.id,
              email: user.email,
              name: user.name || user.username,
              username: user.username,
              isAdmin: user.isAdmin,
            };
          }

          console.log('[NextAuth] Authentication failed');
          return null;
        } catch (err) {
          // eslint-disable-next-line no-console
          console.error('[NextAuth] Credentials authorize error:', err);
          return null;
        }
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
    pages: {
      signIn: '/signin',
      signOut: '/signin',
      error: '/signin',
      newUser: '/channels',
    },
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

          const t = token as JWT & {
            user?: { name?: string; email?: string; image?: string; username?: string };
            username?: string;
            isAdmin?: boolean;
          };
          t.user = {
            name: user.name ?? undefined,
            email: user.email ?? undefined,
            image: user.image ?? undefined,
            username: (user as { username?: string }).username ?? undefined,
          };
          t.username = (user as { username?: string }).username;
          t.isAdmin = (user as { isAdmin?: boolean }).isAdmin;

          console.log('[NextAuth JWT] Token created with sub:', token.sub);
          return t;
        }

        console.log('[NextAuth JWT] No user, returning existing token. Sub:', token.sub);
        return token;
      },
      async session({ session, token }): Promise<Session> {
        console.log('[NextAuth Session] Callback called. Token sub:', token.sub);

        // Merge token.user into session.user for easy access on the client
        const t = token as JWT & {
          user?: { name?: string; email?: string; image?: string; username?: string };
          username?: string;
          isAdmin?: boolean;
        };

        // CRITICAL: Set user ID from token.sub
        if (token.sub) {
          (session.user as { id?: string }).id = token.sub;
        }

        if (t.user) {
          session.user = { ...(session.user ?? {}), ...t.user } as Session['user'];
          (session.user as { username?: string; isAdmin?: boolean }).username = t.username;
          (session.user as { username?: string; isAdmin?: boolean }).isAdmin = t.isAdmin;
          console.log('[NextAuth Session] Session user set:', session.user?.email);
        }
        return session;
      },
    },
  };

  return options;
}
