/**
 * Lightweight client hook for Socket.IO placed inside `app/` so Next.js
 * can bundle it without importing modules from outside the app directory.
 */
'use client';

import { useEffect, useRef, useState } from 'react';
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

export function useSocket(
  onMessage?: (msg: Message) => void,
  onMessageEdited?: (event: MessageEditedEvent) => void,
  onMessageDeleted?: (event: MessageDeletedEvent) => void,
) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const onMessageRef = useRef(onMessage);
  const onMessageEditedRef = useRef(onMessageEdited);
  const onMessageDeletedRef = useRef(onMessageDeleted);

  // Keep the callback refs up to date
  useEffect(() => {
    onMessageRef.current = onMessage;
    onMessageEditedRef.current = onMessageEdited;
    onMessageDeletedRef.current = onMessageDeleted;
  }, [onMessage, onMessageEdited, onMessageDeleted]);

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

        const socket = io(backendUrl, {
          auth: { token },
          transports: ['websocket'],
          reconnection: true,
        });

        socket.on('connect', () => {
          // eslint-disable-next-line no-console
          console.log('Socket connected');
          if (mounted) setIsConnected(true);
        });

        socket.on('disconnect', (reason) => {
          // eslint-disable-next-line no-console
          console.log('Socket disconnected:', reason);
          if (mounted) setIsConnected(false);
        });

        socket.on('connect_error', (error) => {
          // eslint-disable-next-line no-console
          console.error('Socket connection error:', (error as Error).message);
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

  const joinChannel = (channelId: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit(
      'join:channel',
      { channelId },
      (resp: { ok?: boolean; error?: string }) => {
        if (!resp.ok) console.error('Failed to join channel:', resp.error);
      },
    );
  };

  const sendMessage = (channelId: string, content: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit(
      'message:send',
      { channelId, content },
      (resp: { ok?: boolean; error?: string }) => {
        if (!resp.ok) console.error('Failed to send message:', resp.error);
      },
    );
  };

  return { socket: socketRef.current, isConnected, joinChannel, sendMessage };
}
