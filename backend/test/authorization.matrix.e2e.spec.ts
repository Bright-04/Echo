/**
 * Every protected route, called by every kind of user, with the exact status
 * each one must get. A row that changes is a change to who can do what.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { clearDatabase, createTestApp, seedWorld, tokenFor } from './support/world';

const CALLERS = ['anonymous', 'outsider', 'member', 'insider', 'admin', 'owner'] as const;
type Method = 'get' | 'post' | 'patch' | 'delete';
type Row = [string, Method, string, object | undefined, number[]];

// Expected statuses are in CALLERS order. `insider` is a plain member who has
// been added to the private channel; admin and owner have not.
const MATRIX: Row[] = [
  // Servers
  ['view server', 'get', '/servers/srv', undefined, [401, 403, 200, 200, 200, 200]],
  ['list members', 'get', '/servers/srv/members', undefined, [401, 403, 200, 200, 200, 200]],
  ['edit server', 'patch', '/servers/srv', { name: 'New' }, [401, 403, 403, 403, 200, 200]],
  // No file is sent, so an authorised caller reaches the 400 from the handler.
  ['upload icon', 'post', '/servers/srv/icon', undefined, [401, 403, 403, 403, 400, 400]],
  ['delete server', 'delete', '/servers/srv', undefined, [401, 403, 403, 403, 403, 204]],
  [
    'kick a member',
    'delete',
    '/servers/srv/members/member',
    undefined,
    [401, 403, 403, 403, 204, 204],
  ],
  [
    'kick an admin',
    'delete',
    '/servers/srv/members/admin2',
    undefined,
    [401, 403, 403, 403, 403, 204],
  ],
  [
    'kick the owner',
    'delete',
    '/servers/srv/members/owner',
    undefined,
    [401, 403, 403, 403, 403, 403],
  ],
  [
    'change a role',
    'patch',
    '/servers/srv/members/member',
    { role: 'ADMIN' },
    [401, 403, 403, 403, 403, 200],
  ],

  // Channels
  ['list channels', 'get', '/channels?serverId=srv', undefined, [401, 403, 200, 200, 200, 200]],
  [
    'create channel',
    'post',
    '/channels',
    { serverId: 'srv', name: 'new' },
    [401, 403, 403, 403, 201, 201],
  ],
  ['view public channel', 'get', '/channels/pub', undefined, [401, 403, 200, 200, 200, 200]],
  ['view private channel', 'get', '/channels/priv', undefined, [401, 403, 403, 200, 403, 403]],
  ['edit channel', 'patch', '/channels/priv', { name: 'renamed' }, [401, 403, 403, 403, 200, 200]],
  ['delete channel', 'delete', '/channels/priv', undefined, [401, 403, 403, 403, 204, 204]],
  [
    'private voice state',
    'get',
    '/channels/priv/voice-state',
    undefined,
    [401, 403, 403, 200, 403, 403],
  ],
  [
    'list channel members',
    'get',
    '/channels/priv/members',
    undefined,
    [401, 403, 403, 200, 403, 403],
  ],
  [
    'add channel member',
    'post',
    '/channels/priv/members',
    { userId: 'member' },
    [401, 403, 403, 403, 201, 201],
  ],
  [
    'remove channel member',
    'delete',
    '/channels/priv/members/insider',
    undefined,
    [401, 403, 403, 403, 204, 204],
  ],
  ['create channel invite', 'post', '/channels/priv/invites', {}, [401, 403, 403, 403, 201, 201]],
  [
    'list channel invites',
    'get',
    '/channels/priv/invites',
    undefined,
    [401, 403, 403, 403, 200, 200],
  ],
  [
    'revoke channel invite',
    'delete',
    '/channels/priv/invites/priv-code',
    undefined,
    [401, 403, 403, 403, 204, 204],
  ],

  // Messages. `pub-msg` was written by member, `priv-msg` by insider.
  [
    'read public messages',
    'get',
    '/channels/pub/messages',
    undefined,
    [401, 403, 200, 200, 200, 200],
  ],
  [
    'post public message',
    'post',
    '/channels/pub/messages',
    { content: 'x' },
    [401, 403, 201, 201, 201, 201],
  ],
  [
    'read private messages',
    'get',
    '/channels/priv/messages',
    undefined,
    [401, 403, 403, 200, 403, 403],
  ],
  [
    'post private message',
    'post',
    '/channels/priv/messages',
    { content: 'x' },
    [401, 403, 403, 201, 403, 403],
  ],
  ['edit message', 'patch', '/messages/pub-msg', { content: 'y' }, [401, 403, 200, 403, 403, 403]],
  ['delete message', 'delete', '/messages/pub-msg', undefined, [401, 403, 204, 403, 204, 204]],
  [
    'delete private message',
    'delete',
    '/messages/priv-msg',
    undefined,
    [401, 403, 403, 204, 204, 204],
  ],
  [
    'list private attachments',
    'get',
    '/messages/priv-msg/attachments',
    undefined,
    [401, 403, 403, 200, 403, 403],
  ],
  [
    'delete attachment',
    'delete',
    '/attachments/priv-att',
    undefined,
    [401, 403, 403, 204, 204, 204],
  ],

  // Server invites
  ['create server invite', 'post', '/invites/servers/srv', {}, [401, 403, 403, 403, 201, 201]],
  [
    'list server invites',
    'get',
    '/invites/servers/srv/list',
    undefined,
    [401, 403, 403, 403, 200, 200],
  ],
  [
    'delete server invite',
    'delete',
    '/invites/srv-code',
    undefined,
    [401, 403, 403, 403, 204, 204],
  ],
  ['view server invite', 'get', '/invites/srv-code', undefined, [401, 200, 200, 200, 200, 200]],
  // Members get 400 because they are already in the server.
  ['join server', 'post', '/invites/srv-code/join', undefined, [401, 201, 400, 400, 400, 400]],

  // Anything scoped to the caller
  ['list own servers', 'get', '/servers', undefined, [401, 200, 200, 200, 200, 200]],
  ['create server', 'post', '/servers', { name: 'New' }, [401, 201, 201, 201, 201, 201]],
  ['list own channels', 'get', '/channels', undefined, [401, 200, 200, 200, 200, 200]],
  ['view own profile', 'get', '/users', undefined, [401, 200, 200, 200, 200, 200]],
  ['view token owner', 'get', '/api/protected', undefined, [401, 200, 200, 200, 200, 200]],

  // Another user's account. No file is sent, so the user themselves reaches the 400.
  ['view a profile', 'get', '/users/member@example.com', undefined, [401, 403, 200, 403, 403, 403]],
  [
    'edit a profile',
    'patch',
    '/users/member@example.com',
    { name: 'New' },
    [401, 403, 200, 403, 403, 403],
  ],
  [
    'delete an account',
    'delete',
    '/users/member@example.com',
    undefined,
    [401, 403, 204, 403, 403, 403],
  ],
  ['change an avatar', 'post', '/users/member/avatar', undefined, [401, 403, 400, 403, 403, 403]],
  [
    'attach a file',
    'post',
    '/messages/pub-msg/attachments',
    undefined,
    [401, 403, 400, 403, 403, 403],
  ],
  [
    'join channel by invite',
    'post',
    '/channels/join/priv-code',
    undefined,
    [401, 403, 201, 201, 201, 201],
  ],
];

// Routes that need no sign-in. Anything not listed here must have a row above.
const PUBLIC = [
  'GET /health',
  'POST /auth/login',
  'POST /auth/register',
  'POST /users',
  'GET /users/check-username/:username',
];

type Layer = { regexp: RegExp; route?: { path: string; methods: Record<string, boolean> } };

describe('Authorization matrix (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  beforeEach(() => seedWorld(prisma));
  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  it('covers every route in the app', () => {
    const layers: Layer[] = app.getHttpAdapter().getInstance()._router.stack;
    const routes = layers.flatMap(({ regexp, route }) =>
      route
        ? Object.keys(route.methods).map((method) => ({
            method,
            regexp,
            name: `${method.toUpperCase()} ${route.path}`,
          }))
        : [],
    );
    const covered = MATRIX.map(([, method, path]) => {
      const url = path.split('?')[0];
      return routes.find((r) => r.method === method && r.regexp.test(url))?.name;
    });
    const missing = routes.map((r) => r.name).filter((name) => !covered.includes(name));
    expect(missing.sort()).toEqual([...PUBLIC].sort());
  });

  const cases = MATRIX.flatMap(([action, method, path, body, statuses]) =>
    CALLERS.map((caller, i) => ({ action, method, path, body, caller, status: statuses[i] })),
  );

  it.each(cases)('$action as $caller -> $status', async (c) => {
    const req = request(app.getHttpServer())[c.method](c.path);
    if (c.caller !== 'anonymous') req.set('Authorization', `Bearer ${tokenFor(c.caller)}`);
    const res = await req.send(c.body);
    expect(res.status).toBe(c.status);
  });

  it.each([
    ['get', '/servers/missing'],
    ['delete', '/servers/missing'],
    ['get', '/channels/missing'],
    ['delete', '/channels/missing'],
    ['get', '/channels/missing/messages'],
    ['delete', '/messages/missing'],
  ] as [Method, string][])('%s %s -> 404', async (method, path) => {
    const res = await request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${tokenFor('owner')}`);
    expect(res.status).toBe(404);
  });
});
