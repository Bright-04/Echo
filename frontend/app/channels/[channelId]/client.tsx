'use client';

import React, { useEffect, useState } from 'react';
import { useSocket } from '../../hooks/useSocket';

type Message = {
  id: string;
  channelId: string;
  authorId?: string;
  content: string;
  createdAt: string;
};

export default function ClientChannel({ channelId }: { channelId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const { joinChannel, sendMessage, isConnected } = useSocket((msg) => {
    setMessages((prev) => [...prev, msg]);
  });

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
        const res = await fetch(`${backend}/channels/${channelId}/messages`);
        if (!res.ok) throw new Error('Failed to fetch messages');
        const data = await res.json();
        if (mounted) setMessages(data);
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Failed to load messages', e);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, [channelId]);

  useEffect(() => {
    if (joinChannel) joinChannel(channelId);
  }, [joinChannel, channelId]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!content.trim()) return;
    try {
      sendMessage(channelId, content.trim());
      setContent('');
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Failed to send message', err);
    }
  };

  return (
    <main className="p-4">
      <h2 className="text-lg font-medium mb-2">Channel: {channelId}</h2>
      <div className="mb-4">
        <p className="text-sm text-gray-500">
          Socket: {isConnected ? '🟢 connected' : '🔴 disconnected'}
        </p>
        {!isConnected && (
          <p className="text-sm text-amber-600 mt-1">
            ⚠️ Not connected. Please{' '}
            <a href="/api/auth/signin" className="underline font-medium">
              sign in
            </a>{' '}
            to enable real-time chat.
          </p>
        )}
      </div>

      {loading ? (
        <p>Loading messages…</p>
      ) : (
        <ul className="space-y-2 mb-4">
          {messages.map((m) => (
            <li key={m.id} className="p-2 border rounded">
              <div className="text-sm text-gray-600">{m.authorId ?? 'unknown'}</div>
              <div>{m.content}</div>
              <div className="text-xs text-gray-400">{new Date(m.createdAt).toLocaleString()}</div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          className="flex-1 border px-3 py-2 rounded"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write a message..."
        />
        <button className="px-4 py-2 bg-blue-600 text-white rounded">Send</button>
      </form>
    </main>
  );
}
