import { HttpException, Injectable, Logger } from '@nestjs/common';
import { AccessService } from '../common/access/access.service';
import { type Occupant, RealtimeRooms } from './realtime.rooms';
import { TypingService } from './typing.service';
import { VoiceService } from './voice.service';

/**
 * Access is checked when a socket enters a channel. This checks it again after a
 * change that can take access away: a kick, a removal from a channel, a channel
 * turning private, or a channel or server being deleted.
 */
@Injectable()
export class EvictionService {
  private readonly logger = new Logger(EvictionService.name);

  constructor(
    private access: AccessService,
    private rooms: RealtimeRooms,
    private typing: TypingService,
    private voice: VoiceService,
  ) {}

  recheckUser(userId: string): Promise<void> {
    return this.recheck((occupant) => occupant.userId === userId);
  }

  recheckChannels(channelIds: string[]): Promise<void> {
    return this.recheck((occupant) => channelIds.includes(occupant.channelId));
  }

  private async recheck(affected: (occupant: Occupant) => boolean): Promise<void> {
    const occupants = [...this.rooms.occupants(), ...this.voice.occupants()].filter(affected);
    const unique = new Map(occupants.map((o) => [`${o.channelId} ${o.userId}`, o]));
    await Promise.all(
      Array.from(unique.values(), async (occupant) => {
        if (await this.mayStay(occupant)) return;
        this.rooms.evict(occupant);
        this.typing.stop(occupant.channelId, occupant.userId);
        this.voice.leave(occupant.channelId, occupant.userId);
      }),
    );
  }

  /** If the check itself fails, the user is put out and can join again. */
  private async mayStay({ userId, channelId }: Occupant): Promise<boolean> {
    try {
      await this.access.requireChannelAccess(userId, channelId);
      return true;
    } catch (err) {
      if (!(err instanceof HttpException)) {
        this.logger.error('Failed to recheck channel access:', err);
      }
      return false;
    }
  }
}
