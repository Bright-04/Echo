/**
 * Lightweight client hook for Socket.IO placed inside `app/` so Next.js
 * can bundle it without importing modules from outside the app directory.
 */
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

type Message = {
  id: string;
  channelId: string;
  authorId?: string;
  author?: {
    id: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
  };
  content: string;
  createdAt: string;
};

async function fetchJwt(): Promise<string | null> {
  try {
    const res = await fetch('/api/auth/token', { cache: 'no-store' });
    if (!res.ok) {
      return null;
    }
    const body = (await res.json()) as { token?: string | null };
    return body.token ?? null;
  } catch (e) {
    return null;
  }
}

type MessageEditedEvent = {
  id: string;
  content: string;
  editedAt: string;
};

type MessageDeletedEvent = {
  id: string;
  channelId: string;
};

type TypingUpdateEvent = {
  channelId: string;
  userId: string;
  username: string;
  isTyping: boolean;
};

type PresenceUpdateEvent = {
  userId: string;
  status: 'online' | 'offline' | 'away';
  timestamp: string;
};

export function useSocket(
  onMessage?: (msg: Message) => void,
  onMessageEdited?: (event: MessageEditedEvent) => void,
  onMessageDeleted?: (event: MessageDeletedEvent) => void,
  onTypingUpdate?: (event: TypingUpdateEvent) => void,
  onPresenceUpdate?: (event: PresenceUpdateEvent) => void,
  onReconnect?: () => void,
  onChannelRemoved?: (event: { channelId: string }) => void,
) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const onMessageRef = useRef(onMessage);
  const onMessageEditedRef = useRef(onMessageEdited);
  const onMessageDeletedRef = useRef(onMessageDeleted);
  const onTypingUpdateRef = useRef(onTypingUpdate);
  const onPresenceUpdateRef = useRef(onPresenceUpdate);
  const onReconnectRef = useRef(onReconnect);
  const onChannelRemovedRef = useRef(onChannelRemoved);

  // Keep the callback refs up to date
  useEffect(() => {
    onMessageRef.current = onMessage;
    onMessageEditedRef.current = onMessageEdited;
    onMessageDeletedRef.current = onMessageDeleted;
    onTypingUpdateRef.current = onTypingUpdate;
    onPresenceUpdateRef.current = onPresenceUpdate;
    onReconnectRef.current = onReconnect;
    onChannelRemovedRef.current = onChannelRemoved;
  }, [
    onMessage,
    onMessageEdited,
    onMessageDeleted,
    onTypingUpdate,
    onPresenceUpdate,
    onReconnect,
    onChannelRemoved,
  ]);

  useEffect(() => {
    let mounted = true;

    async function connect() {
      try {
        const token = await fetchJwt();
        if (!token || !mounted) return;

        const parts = token.split('.');
        if (parts.length === 3) {
          try {
            const payload = JSON.parse(atob(parts[1]));
            // eslint-disable-next-line no-console
            console.log('[useSocket] JWT payload:', payload);
          } catch (e) {
            // eslint-disable-next-line no-console
            console.warn('[useSocket] Failed to decode JWT payload', e);
          }
        }

        const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
        console.log('[useSocket] Connecting to backend:', backendUrl);
        console.log('[useSocket] Token available:', !!token);

        const socket = io(backendUrl, {
          auth: { token },
          transports: ['websocket', 'polling'], // Allow fallback to polling in Docker
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionAttempts: 5,
        });

        socket.on('connect', () => {
          // eslint-disable-next-line no-console
          console.log('[useSocket] Socket connected successfully');
          console.log('[useSocket] Socket ID:', socket.id);
          if (mounted) {
            setIsConnected(true);
            // Notify component of reconnection
            if (onReconnectRef.current) {
              onReconnectRef.current();
            }
          }
        });

        socket.on('disconnect', (reason) => {
          // eslint-disable-next-line no-console
          console.log('[useSocket] Socket disconnected:', reason);
          if (mounted) setIsConnected(false);
        });

        socket.on('connect_error', (error) => {
          // eslint-disable-next-line no-console
          console.error('[useSocket] Socket connection error:', error);
          console.error('[useSocket] Error message:', (error as Error).message);
          console.error('[useSocket] Backend URL:', backendUrl);
        });

        socket.on('message:new', (msg: Message) => {
          if (mounted && onMessageRef.current) {
            onMessageRef.current(msg);
          }
        });

        socket.on('message:edited', (event: MessageEditedEvent) => {
          if (mounted && onMessageEditedRef.current) {
            onMessageEditedRef.current(event);
          }
        });

        socket.on('message:deleted', (event: MessageDeletedEvent) => {
          if (mounted && onMessageDeletedRef.current) {
            onMessageDeletedRef.current(event);
          }
        });

        socket.on('typing:update', (event: TypingUpdateEvent) => {
          console.log('[useSocket] Received typing:update:', {
            ...event,
            timestamp: new Date().toISOString(),
          });
          if (mounted && onTypingUpdateRef.current) {
            onTypingUpdateRef.current(event);
          }
        });

        socket.on('presence:update', (event: PresenceUpdateEvent) => {
          if (mounted && onPresenceUpdateRef.current) {
            onPresenceUpdateRef.current(event);
          }
        });

        socket.on('channel:removed', (event: { channelId: string }) => {
          if (mounted && onChannelRemovedRef.current) {
            onChannelRemovedRef.current(event);
          }
        });

        socketRef.current = socket;
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('Socket connection error:', err);
      }
    }

    connect();

    return () => {
      mounted = false;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  const joinChannel = useCallback((channelId: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit(
      'join:channel',
      { channelId },
      (resp: { ok?: boolean; error?: string }) => {
        if (!resp.ok) console.error('Failed to join channel:', resp.error);
      },
    );
  }, []);

  const sendMessage = useCallback((channelId: string, content: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit(
      'message:send',
      { channelId, content },
      (resp: { ok?: boolean; error?: string }) => {
        if (!resp.ok) console.error('Failed to send message:', resp.error);
      },
    );
  }, []);

  const sendTypingStart = useCallback((channelId: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit(
      'typing:start',
      { channelId },
      (resp: { ok?: boolean; error?: string }) => {
        if (!resp.ok) console.error('Failed to send typing:start:', resp.error);
      },
    );
  }, []);

  const sendTypingStop = useCallback((channelId: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit(
      'typing:stop',
      { channelId },
      (resp: { ok?: boolean; error?: string }) => {
        if (!resp.ok) console.error('Failed to send typing:stop:', resp.error);
      },
    );
  }, []);

  return {
    socket: socketRef.current,
    isConnected,
    joinChannel,
    sendMessage,
    sendTypingStart,
    sendTypingStop,
  };
}
