'use client';

import { useCallback, useRef, useState } from 'react';
import { authFetch } from '@/lib/apiClient';
import { type Attachment } from '@/components/AttachmentDisplay';

export type ChannelMessage = {
  id: string;
  channelId: string;
  authorId?: string;
  author?: {
    id: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    avatarUrl?: string | null;
  };
  content: string;
  isDeleted?: boolean;
  editedAt?: string | null;
  createdAt: string;
  attachments?: Attachment[];
};

type MessagePage = { items: ChannelMessage[]; nextCursor: string | null };

async function fetchPage(channelId: string, before?: string): Promise<MessagePage> {
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
  const query = before ? `?before=${encodeURIComponent(before)}` : '';
  const res = await authFetch(`${backend}/channels/${channelId}/messages${query}`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || 'Failed to fetch messages');
  }
  return res.json();
}

/**
 * Messages of one channel, oldest first: the newest page, older pages on
 * request, and live messages as they arrive.
 */
export function useChannelMessages(channelId: string) {
  const [messages, setMessages] = useState<ChannelMessage[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  // Each loadLatest starts a new generation. Responses from an earlier one belong
  // to a list that is no longer on screen, so they are dropped.
  const generation = useRef(0);
  const olderInFlight = useRef(false);

  const loadLatest = useCallback(async () => {
    const mine = ++generation.current;
    olderInFlight.current = false;
    setLoadingOlder(false);
    const page = await fetchPage(channelId);
    if (mine !== generation.current) return;
    setMessages(page.items);
    setCursor(page.nextCursor);
  }, [channelId]);

  /** `beforeInsert` runs just before the page is added, so callers can hold the scroll position. */
  const loadOlder = useCallback(
    async (beforeInsert?: () => void) => {
      if (!cursor || olderInFlight.current) return;
      const mine = generation.current;
      olderInFlight.current = true;
      setLoadingOlder(true);
      try {
        const page = await fetchPage(channelId, cursor);
        if (mine !== generation.current) return;
        beforeInsert?.();
        setMessages((prev) => [...page.items, ...prev]);
        setCursor(page.nextCursor);
      } finally {
        if (mine === generation.current) {
          olderInFlight.current = false;
          setLoadingOlder(false);
        }
      }
    },
    [channelId, cursor],
  );

  const addMessage = useCallback(
    (message: ChannelMessage) => {
      if (message.channelId !== channelId) return;
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
    },
    [channelId],
  );

  return {
    messages,
    setMessages,
    hasOlder: cursor !== null,
    loadingOlder,
    loadLatest,
    loadOlder,
    addMessage,
  };
}
