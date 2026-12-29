import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { authFetch } from './apiClient';
import { getAuthOptions } from './auth';

const TOKEN = 'header-part.payload-part.signature-part';
const EMAIL = 'alice@example.com';
let output = '';

beforeEach(() => {
  output = '';
  for (const method of ['log', 'info', 'debug', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation((...args) => {
      output += JSON.stringify(args);
    });
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('authFetch does not log the token, even when the request fails', async () => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubGlobal('fetch', async (input: string) =>
    input === '/api/auth/token'
      ? new Response(JSON.stringify({ token: TOKEN }))
      : new Response('{}', { status: 500 }),
  );
  await authFetch('http://api.test/servers');
  expect(output).not.toContain(TOKEN.slice(0, 10));
});

it('signing in does not log who signed in', async () => {
  vi.stubEnv('NEXTAUTH_SECRET', 'secret');
  const user = { id: 'user-1', email: EMAIL, name: 'Alice', username: 'alice' };
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(user)));
  const { providers, callbacks } = getAuthOptions();

  const credentials = providers[0].options as unknown as {
    authorize: (c: Record<string, string>) => Promise<unknown>;
  };
  expect(await credentials.authorize({ username: EMAIL, password: 'pw' })).toMatchObject(user);

  type JwtArgs = Parameters<NonNullable<NonNullable<typeof callbacks>['jwt']>>[0];
  type SessionArgs = Parameters<NonNullable<NonNullable<typeof callbacks>['session']>>[0];
  const token = await callbacks!.jwt!({ token: {}, user, account: null } as unknown as JwtArgs);
  const session = await callbacks!.session!({ session: { user: {} }, token } as SessionArgs);
  expect(session).toMatchObject({ user: { id: 'user-1', email: EMAIL } });

  expect(output).toBe('');
});
