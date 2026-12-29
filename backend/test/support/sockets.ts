import type { INestApplication } from '@nestjs/common';
import type { AddressInfo } from 'net';
import { io, type Socket } from 'socket.io-client';
import { tokenFor, type UserId } from './world';

export type Ack = { ok: boolean; error?: string; users?: { userId: string }[] };

/** A connected user that records every event the server sends it. */
export class TestClient {
  readonly received: { event: string; data: Record<string, unknown> }[] = [];

  constructor(readonly socket: Socket) {
    socket.onAny((event, data) => this.received.push({ event, data }));
  }

  send(event: string, body: object): Promise<Ack> {
    return this.socket.timeout(3000).emitWithAck(event, body);
  }

  got(event: string): Record<string, unknown>[] {
    return this.received.filter((r) => r.event === event).map((r) => r.data);
  }

  async waitFor(event: string, matches: object = {}): Promise<Record<string, unknown>> {
    const wanted = Object.entries(matches);
    for (const deadline = Date.now() + 3000; Date.now() < deadline;) {
      const hit = this.got(event).find((data) => wanted.every(([k, v]) => data[k] === v));
      if (hit) return hit;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`No ${event} ${JSON.stringify(matches)} in ${JSON.stringify(this.received)}`);
  }

  /** Events arrive in order, so after a round trip everything sent earlier has been recorded. */
  async settle(): Promise<void> {
    await this.send('join:channel', {});
  }
}

export class TestClients {
  private readonly sockets: Socket[] = [];
  private url = '';

  async listen(app: INestApplication): Promise<void> {
    const server = await app.listen(0, '127.0.0.1');
    this.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  async connect(userId: UserId): Promise<TestClient> {
    const socket = io(this.url, {
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      auth: { token: tokenFor(userId) },
    });
    this.sockets.push(socket);
    const client = new TestClient(socket);
    await new Promise<void>((resolve, reject) => {
      socket.on('connect', () => resolve());
      socket.on('connect_error', reject);
    });
    return client;
  }

  /** Connects and joins a channel. */
  async join(userId: UserId, channelId: string): Promise<TestClient> {
    const client = await this.connect(userId);
    expect(await client.send('join:channel', { channelId })).toEqual({ ok: true });
    return client;
  }

  async sendAll(event: string, body: object): Promise<void> {
    await Promise.all(this.sockets.map((s) => s.timeout(3000).emitWithAck(event, body)));
  }

  disconnectAll(): void {
    this.sockets.splice(0).forEach((socket) => socket.disconnect());
  }
}
