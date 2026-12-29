import { Injectable, Logger } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { displayName } from '../common/utils/display-name';
import { RealtimeRooms } from './realtime.rooms';

const EXPIRES_AFTER_MS = 3000;

@Injectable()
export class TypingService {
  private readonly logger = new Logger(TypingService.name);
  /** channelId -> userId -> expiry timer */
  private readonly typing = new Map<string, Map<string, NodeJS.Timeout>>();

  constructor(
    private users: UsersService,
    private rooms: RealtimeRooms,
  ) {}

  start(channelId: string, userId: string): void {
    const inChannel = this.typing.get(channelId) ?? new Map<string, NodeJS.Timeout>();
    this.typing.set(channelId, inChannel);
    clearTimeout(inChannel.get(userId));
    inChannel.set(
      userId,
      setTimeout(() => this.stop(channelId, userId), EXPIRES_AFTER_MS),
    );
    void this.announce(channelId, userId, true);
  }

  /** Does nothing unless the user was typing there. */
  stop(channelId: string, userId: string): void {
    const inChannel = this.typing.get(channelId);
    const timer = inChannel?.get(userId);
    if (!inChannel || !timer) return;
    clearTimeout(timer);
    inChannel.delete(userId);
    if (inChannel.size === 0) this.typing.delete(channelId);
    void this.announce(channelId, userId, false);
  }

  stopAll(userId: string): void {
    for (const channelId of Array.from(this.typing.keys())) this.stop(channelId, userId);
  }

  private async announce(channelId: string, userId: string, isTyping: boolean): Promise<void> {
    try {
      const username = displayName(await this.users.findById(userId));
      this.rooms.toChannel(channelId, 'typing:update', { channelId, userId, username, isTyping });
    } catch (err) {
      this.logger.error('Failed to announce typing:', err);
    }
  }
}
