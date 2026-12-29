import { randomUUID } from 'node:crypto';
import { test as base, expect, type Browser, type Page } from '@playwright/test';

const API = 'http://localhost:4000';
const PASSWORD = process.env.SEED_DEMO_PASSWORD || 'demo-password';

/** A signed-in user with their own browser session. */
export class Person {
  constructor(readonly page: Page) {}

  static async signIn(browser: Browser, username: string): Promise<Person> {
    const page = await (await browser.newContext()).newPage();
    const { csrfToken } = await (await page.request.get('/api/auth/csrf')).json();
    await page.request.post('/api/auth/callback/credentials', {
      form: { csrfToken, username, password: PASSWORD, json: 'true' },
    });
    const { user } = await (await page.request.get('/api/auth/session')).json();
    expect(user?.username).toBe(username);
    return new Person(page);
  }

  /** Calls the API as this user, for setup that is not what the test is about. */
  async api<T>(method: string, path: string, data?: object): Promise<T> {
    const { token } = await (await this.page.request.get('/api/auth/token')).json();
    const res = await this.page.request.fetch(API + path, {
      method,
      data,
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.ok(), `${method} ${path} -> ${res.status()}`).toBe(true);
    return res.status() === 204 ? (undefined as T) : res.json();
  }

  /** Opens a channel and waits until the server has confirmed the live connection to it. */
  open(channelId: string): Promise<void> {
    return this.rejoins(() => this.page.goto(`/channels/${channelId}`));
  }

  /** Does something that makes the page connect, and waits until it has joined the channel. */
  async rejoins(action: () => Promise<unknown>): Promise<void> {
    const joined = this.page.waitForEvent('websocket').then((socket) =>
      socket.waitForEvent('framereceived', {
        predicate: ({ payload }) => /^43\d+\[\{"ok":true/.test(payload.toString()),
      }),
    );
    await action();
    await joined;
  }

  async say(text: string): Promise<void> {
    await this.page.getByPlaceholder('Write a message...').fill(text);
    await this.page.keyboard.press('Enter');
  }

  message(text: string) {
    return this.page.getByRole('main').getByText(text, { exact: true });
  }
}

type Room = { serverId: string; channelId: string; bobId: string };

/** Alice owns a new server that Bob has joined, so tests never share data. */
export const test = base.extend<{ alice: Person; bob: Person; room: Room }>({
  alice: async ({ browser }, use) => {
    const alice = await Person.signIn(browser, 'alice');
    await use(alice);
    await alice.page.context().close();
  },
  bob: async ({ browser }, use) => {
    const bob = await Person.signIn(browser, 'bob');
    await use(bob);
    await bob.page.context().close();
  },
  room: async ({ alice, bob }, use) => {
    const name = `e2e ${randomUUID().slice(0, 8)}`;
    const server = await alice.api<{ id: string }>('POST', '/servers', { name });
    const channel = await alice.api<{ id: string }>('POST', '/channels', {
      serverId: server.id,
      name: 'lobby',
      voiceEnabled: true,
    });
    const invite = await alice.api<{ code: string }>('POST', `/invites/servers/${server.id}`, {});
    const { userId } = await bob.api<{ userId: string }>('POST', `/invites/${invite.code}/join`);
    await use({ serverId: server.id, channelId: channel.id, bobId: userId });
    await alice.api('DELETE', `/servers/${server.id}`);
  },
});

export { expect };
