'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

type Channel = { id: string; name: string; serverId?: string };

export default function ChannelsPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
        const res = await fetch(`${backend}/channels`);
        if (!res.ok) throw new Error('Failed to fetch channels');
        const data = await res.json();
        if (mounted) setChannels(data);
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Failed to load channels', e);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <main className="p-6">
      <h1 className="text-xl font-semibold mb-4">Channels</h1>
      {loading ? (
        <p>Loading channels…</p>
      ) : channels.length === 0 ? (
        <p>No channels yet. Seed the DB or create one.</p>
      ) : (
        <ul className="space-y-2">
          {channels.map((c) => (
            <li key={c.id} className="p-2 border rounded">
              <Link href={`/channels/${c.id}`} className="text-blue-600">
                #{c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
