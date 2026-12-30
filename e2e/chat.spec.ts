import { randomUUID } from 'node:crypto';
import { expect, test } from './support';

test('a new user can sign up and lands signed in', async ({ page }) => {
  const username = `user-${randomUUID().slice(0, 8)}`;
  await page.goto('/signup');
  await page.locator('#username').fill(username);
  await page.locator('#displayName').fill('New User');
  await page.locator('#email').fill(`${username}@example.com`);
  await page.locator('#password').fill('Str0ng-passw0rd!');
  await page.locator('#confirmPassword').fill('Str0ng-passw0rd!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/servers');
  const { user } = await (await page.request.get('/api/auth/session')).json();
  expect(user.username).toBe(username);
});

test('two people chat live, and each message appears once', async ({ alice, bob, room }) => {
  await alice.open(room.channelId);
  await bob.open(room.channelId);
  await alice.say('hello bob');
  await expect(bob.message('hello bob')).toBeVisible();
  await bob.say('hello alice');
  await expect(alice.message('hello alice')).toHaveCount(1);
  await expect(bob.message('hello alice')).toHaveCount(1);
});

test('a private channel is hidden from people who are not in it', async ({ alice, bob, room }) => {
  const secret = await alice.api<{ id: string }>('POST', '/channels', {
    serverId: room.serverId,
    name: 'secret-plans',
    isPublic: false,
  });
  await alice.open(secret.id);
  await alice.say('only for me');
  await expect(alice.message('only for me')).toBeVisible();

  await bob.page.goto(`/channels/${secret.id}`);
  await expect(bob.page.getByText(/Access Denied/)).toBeVisible();
  await expect(bob.page.getByText('only for me')).toHaveCount(0);
  await expect(bob.page.getByText('secret-plans')).toHaveCount(0);
});

test('older messages load on request without moving the page', async ({ alice, room }) => {
  for (let i = 1; i <= 60; i++) {
    await alice.api('POST', `/channels/${room.channelId}/messages`, { content: `note ${i}` });
  }
  await alice.open(room.channelId);
  await expect(alice.message('note 60')).toBeInViewport();
  await expect(alice.message('note 10')).toHaveCount(0);

  const oldest = alice.message('note 11');
  await oldest.scrollIntoViewIfNeeded();
  const more = alice.page.getByRole('button', { name: 'Load older messages' });
  await more.scrollIntoViewIfNeeded();
  await more.click();
  await expect(alice.message('note 1')).toHaveCount(1);
  await expect(oldest).toBeInViewport();
  await expect(more).toHaveCount(0);
});

test('two people can hold a call', async ({ alice, bob, room }) => {
  for (const { page } of [alice, bob]) {
    await page.addInitScript(() => {
      const Original = window.RTCPeerConnection;
      const peers: RTCPeerConnection[] = [];
      Object.assign(window, { peers });
      window.RTCPeerConnection = class extends Original {
        constructor(config?: RTCConfiguration) {
          super(config);
          peers.push(this);
        }
      };
    });
  }
  const connected = () =>
    (window as unknown as { peers: RTCPeerConnection[] }).peers.some(
      (peer) => peer.connectionState === 'connected',
    );
  // The server must know Alice is in the call before Bob joins, or neither sends an offer.
  await alice.page.goto(`/channels/${room.channelId}/voice`);
  await expect
    .poll(async () => {
      const path = `/channels/${room.channelId}/voice-state`;
      return (await alice.api<{ participants: unknown[] }>('GET', path)).participants.length;
    })
    .toBe(1);
  await bob.page.goto(`/channels/${room.channelId}/voice`);
  await alice.page.waitForFunction(connected);
  await bob.page.waitForFunction(connected);
});

test('someone kicked is told, and receives nothing more', async ({ alice, bob, room }) => {
  // Read the raw frames: the page hides messages after a kick even if they still arrive.
  let received = '';
  bob.page.on('websocket', (s) => s.on('framereceived', (f) => (received += f.payload)));
  await alice.open(room.channelId);
  await bob.open(room.channelId);
  await alice.say('before');
  await expect(bob.message('before')).toBeVisible();

  await alice.api('DELETE', `/servers/${room.serverId}/members/${room.bobId}`);
  await expect(bob.page.getByText('You no longer have access to this channel.')).toBeVisible();

  await alice.say('after');
  await expect(alice.message('after')).toBeVisible();
  await bob.page.reload();
  await expect(bob.page.getByText(/Access Denied/)).toBeVisible();
  expect(received).toContain('before');
  expect(received).not.toContain('after');
});

test('messages keep arriving after the connection drops', async ({ alice, bob, room }) => {
  await bob.page.addInitScript(() => {
    const Original = window.WebSocket;
    const sockets: WebSocket[] = [];
    Object.assign(window, { sockets });
    window.WebSocket = class extends Original {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        sockets.push(this);
      }
    };
  });
  await alice.open(room.channelId);
  await bob.open(room.channelId);

  await bob.rejoins(() =>
    bob.page.evaluate(() => {
      (window as unknown as { sockets: WebSocket[] }).sockets.forEach((socket) => socket.close());
    }),
  );
  await alice.say('still there?');
  await expect(bob.message('still there?')).toBeVisible();
});
