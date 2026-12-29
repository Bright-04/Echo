import { Injectable } from '@nestjs/common';
import type { Server, Socket } from 'socket.io';

const CHANNEL = 'channel:';
const userRoom = (userId: string) => `user:${userId}`;
const channelRoom = (channelId: string) => `${CHANNEL}${channelId}`;

export type Occupant = { userId: string; channelId: string };

/**
 * Which sockets belong to whom. Every socket is in its user's room, and in the
 * room of each channel it has open.
 */
@Injectable()
export class RealtimeRooms {
  private io!: Server;

  attach(io: Server): void {
    this.io = io;
  }

  addSocket(socket: Socket, userId: string) {
    return socket.join(userRoom(userId));
  }

  enterChannel(socket: Socket, channelId: string) {
    return socket.join(channelRoom(channelId));
  }

  leaveChannel(socket: Socket, channelId: string) {
    return socket.leave(channelRoom(channelId));
  }

  isConnected(userId: string): boolean {
    return this.io.sockets.adapter.rooms.has(userRoom(userId));
  }

  toChannel(channelId: string, event: string, data: unknown): void {
    this.io.to(channelRoom(channelId)).emit(event, data);
  }

  toOthersInChannel(channelId: string, userId: string, event: string, data: unknown): void {
    this.io.to(channelRoom(channelId)).except(userRoom(userId)).emit(event, data);
  }

  toUsers(userIds: string[], event: string, data: unknown): void {
    if (userIds.length === 0) return; // Socket.IO treats no rooms as everyone
    this.io.to(userIds.map(userRoom)).emit(event, data);
  }

  /** Everyone with a channel open, once per socket. */
  occupants(): Occupant[] {
    return Array.from(this.io.sockets.sockets.values()).flatMap((socket) =>
      Array.from(socket.rooms)
        .filter((room) => room.startsWith(CHANNEL))
        .map((room) => ({
          userId: socket.data.userId as string,
          channelId: room.slice(CHANNEL.length),
        })),
    );
  }

  /** Takes every socket of the user out of the channel and tells them. */
  evict({ userId, channelId }: Occupant): void {
    this.io.in(userRoom(userId)).socketsLeave(channelRoom(channelId));
    this.toUsers([userId], 'channel:removed', { channelId });
  }
}
