import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeRooms } from './realtime.rooms';

/** Tells people who is online, but only about users they share a server with. */
@Injectable()
export class PresenceService {
  private readonly logger = new Logger(PresenceService.name);

  constructor(
    private prisma: PrismaService,
    private rooms: RealtimeRooms,
  ) {}

  /** Shows the user as online to their peers, and the online peers to the user. */
  async announce(userId: string): Promise<void> {
    if (!this.rooms.isConnected(userId)) return;
    const peers = await this.peersOf(userId);
    this.rooms.toUsers(peers, 'presence:update', update(userId, 'online'));
    for (const peer of [userId, ...peers]) {
      if (!this.rooms.isConnected(peer)) continue;
      this.rooms.toUsers([userId], 'presence:update', update(peer, 'online'));
    }
  }

  async goOffline(userId: string): Promise<void> {
    const peers = await this.peersOf(userId);
    this.rooms.toUsers(peers, 'presence:update', update(userId, 'offline'));
  }

  private async peersOf(userId: string): Promise<string[]> {
    try {
      const peers = await this.prisma.serverMember.findMany({
        where: { userId: { not: userId }, server: { members: { some: { userId } } } },
        select: { userId: true },
        distinct: ['userId'],
      });
      return peers.map((peer) => peer.userId);
    } catch (err) {
      this.logger.error('Failed to look up who shares a server:', err);
      return [];
    }
  }
}

function update(userId: string, status: 'online' | 'offline') {
  return { userId, status, timestamp: new Date().toISOString() };
}
