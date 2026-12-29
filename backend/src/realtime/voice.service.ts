import { Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { displayName } from '../common/utils/display-name';
import { type Occupant, RealtimeRooms } from './realtime.rooms';

export type VoiceSignal = 'voice:offer' | 'voice:answer' | 'voice:ice-candidate';

/** Who is in each call, and the signalling between them. Callers check channel access first. */
@Injectable()
export class VoiceService {
  /** channelId -> userIds */
  private readonly calls = new Map<string, Set<string>>();

  constructor(
    private users: UsersService,
    private rooms: RealtimeRooms,
  ) {}

  participants(channelId: string): string[] {
    return Array.from(this.calls.get(channelId) ?? []);
  }

  occupants(): Occupant[] {
    return Array.from(this.calls).flatMap(([channelId, userIds]) =>
      Array.from(userIds, (userId) => ({ userId, channelId })),
    );
  }

  /** Returns the people who were already in the call. */
  async join(channelId: string, userId: string): Promise<{ userId: string; username: string }[]> {
    const call = this.calls.get(channelId) ?? new Set<string>();
    this.calls.set(channelId, call);
    call.add(userId);

    const [me, ...others] = await Promise.all(
      [userId, ...this.participants(channelId).filter((id) => id !== userId)].map(async (id) => ({
        userId: id,
        username: displayName(await this.users.findById(id)),
      })),
    );
    this.rooms.toOthersInChannel(channelId, userId, 'voice:user-joined', { channelId, ...me });
    return others;
  }

  /** Does nothing unless the user was in that call. */
  leave(channelId: string, userId: string): void {
    const call = this.calls.get(channelId);
    if (!call?.delete(userId)) return;
    if (call.size === 0) this.calls.delete(channelId);
    this.rooms.toChannel(channelId, 'voice:user-left', { channelId, userId });
  }

  leaveAll(userId: string): void {
    for (const channelId of Array.from(this.calls.keys())) this.leave(channelId, userId);
  }

  /** Returns false, and sends nothing, unless both users are in the call. */
  signal(
    event: VoiceSignal,
    channelId: string,
    fromUserId: string,
    toUserId: string,
    payload: object,
  ): boolean {
    const call = this.calls.get(channelId);
    if (!call?.has(fromUserId) || !call.has(toUserId)) return false;
    this.rooms.toUsers([toUserId], event, { channelId, fromUserId, ...payload });
    return true;
  }
}
