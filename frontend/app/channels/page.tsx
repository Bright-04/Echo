'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Hash } from 'lucide-react';
import { ErrorAlert } from '@/components/ui/error-alert';
import { EmptyState } from '@/components/ui/empty-state';
import { ChannelListSkeleton } from '@/components/ui/skeleton';
import { authFetch } from '@/lib/apiClient';

type Channel = { id: string; name: string; serverId?: string };

export default function ChannelsPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadChannels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
      const res = await authFetch(`${backend}/channels`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: 'Failed to fetch channels' }));
        throw new Error(errorData.message || 'Failed to fetch channels');
      }
      const data = await res.json();
      setChannels(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unexpected error occurred');
      // eslint-disable-next-line no-console
      console.error('Failed to load channels', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Channels</h1>
      {loading && <ChannelListSkeleton />}{' '}
      {error && !loading && (
        <ErrorAlert title="Failed to load channels" message={error} onRetry={loadChannels} />
      )}
      {!loading && !error && channels.length === 0 && (
        <EmptyState
          icon={Hash}
          title="No channels yet"
          description="Channels will appear here once they are created. Join a server to get started."
        />
      )}
      {!loading && !error && channels.length > 0 && (
        <ul className="space-y-2">
          {channels.map((c) => (
            <li key={c.id} className="p-4 border rounded-lg hover:border-primary transition-colors">
              <Link
                href={`/channels/${c.id}`}
                className="flex items-center gap-2 text-foreground hover:text-primary"
              >
                <Hash className="h-4 w-4" />
                <span className="font-medium">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
