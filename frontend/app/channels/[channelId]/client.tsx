'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { AlertCircle, Hash, Send } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useSocket } from '../../hooks/useSocket';
import { ErrorAlert } from '@/components/ui/error-alert';
import { MessageSkeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/Button';
import { authFetch } from '@/lib/apiClient';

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

type Channel = {
  id: string;
  name: string;
  serverId: string;
};

export default function ClientChannel({ channelId }: { channelId: string }) {
  const { data: session } = useSession();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { joinChannel, sendMessage, isConnected } = useSocket((msg) => {
    setMessages((prev) => [...prev, msg]);
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadChannelData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

      // Load channel info and messages in parallel
      const [channelRes, messagesRes] = await Promise.all([
        authFetch(`${backend}/channels/${channelId}`),
        authFetch(`${backend}/channels/${channelId}/messages`),
      ]);

      if (!channelRes.ok) {
        const errorData = await channelRes.json().catch(() => ({ message: 'Channel not found' }));
        throw new Error(errorData.message || 'Channel not found');
      }

      if (!messagesRes.ok) {
        const errorData = await messagesRes
          .json()
          .catch(() => ({ message: 'Failed to fetch messages' }));
        throw new Error(errorData.message || 'Failed to fetch messages');
      }

      const channelData = await channelRes.json();
      const messagesData = await messagesRes.json();

      setChannel(channelData);
      setMessages(messagesData);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unexpected error occurred');
      // eslint-disable-next-line no-console
      console.error('Failed to load channel data', e);
    } finally {
      setLoading(false);
    }
  }, [channelId]);

  useEffect(() => {
    loadChannelData();
  }, [loadChannelData]);

  useEffect(() => {
    if (joinChannel) joinChannel(channelId);
  }, [joinChannel, channelId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!content.trim()) return;
    if (!isConnected) {
      setSendError('Not connected to chat server. Please sign in.');
      return;
    }
    try {
      setSendError(null);
      sendMessage(channelId, content.trim());
      setContent('');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send message');
      // eslint-disable-next-line no-console
      console.error('Failed to send message', err);
    }
  };

  return (
    <main className="flex flex-col h-screen max-h-screen">
      {/* Header */}
      <div className="border-b p-4 bg-background">
        <div className="flex items-center gap-2 mb-2">
          <Hash className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-semibold">
            {loading ? 'Loading...' : channel?.name || `Channel ${channelId}`}
          </h2>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-muted-foreground">
            {isConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
        {!isConnected && (
          <div className="mt-2 flex items-start gap-2 p-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md">
            <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 dark:text-amber-200">
              Real-time chat unavailable.{' '}
              <a
                href="/api/auth/signin"
                className="underline font-medium hover:text-amber-900 dark:hover:text-amber-100"
              >
                Sign in
              </a>{' '}
              to enable live messaging.
            </p>
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <MessageSkeleton key={i} />
            ))}
          </div>
        )}

        {error && !loading && (
          <ErrorAlert title="Failed to load channel" message={error} onRetry={loadChannelData} />
        )}

        {!loading && !error && messages.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Hash className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No messages yet. Start the conversation!</p>
          </div>
        )}

        {!loading && !error && messages.length > 0 && (
          <ul className="space-y-3">
            {messages.map((m) => (
              <li
                key={m.id}
                className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-sm font-semibold text-foreground">
                    {m.author?.name ||
                      m.author?.username ||
                      m.author?.email ||
                      (m.authorId === session?.user?.id
                        ? session.user.name || session.user.email
                        : null) ||
                      'Unknown User'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(m.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-foreground">{m.content}</p>
              </li>
            ))}
            <div ref={messagesEndRef} />
          </ul>
        )}
      </div>

      {/* Input */}
      <div className="border-t p-4 bg-background">
        {sendError && (
          <div className="mb-2 p-2 bg-destructive/10 border border-destructive/20 rounded-md">
            <p className="text-xs text-destructive">{sendError}</p>
          </div>
        )}
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            className="flex-1 px-3 py-2 border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={isConnected ? 'Write a message...' : 'Sign in to send messages'}
            disabled={!isConnected}
          />
          <Button type="submit" disabled={!isConnected || !content.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </main>
  );
}
