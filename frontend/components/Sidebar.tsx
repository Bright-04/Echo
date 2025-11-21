'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

type Server = { id: string; name: string };
type Channel = { id: string; serverId: string; name: string };

export default function Sidebar() {
  const [servers, setServers] = useState<Server[]>([]);
  const [channelsByServer, setChannelsByServer] = useState<Record<string, Channel[]>>({});
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        const sres = await fetch(`${backend}/servers`);
        if (!sres.ok) return;
        const sv: Server[] = await sres.json();
        if (!mounted) return;
        setServers(sv);

        // Load channels for each server (small scale - OK for MVP)
        const map: Record<string, Channel[]> = {};
        await Promise.all(
          sv.map(async (server) => {
            try {
              const cres = await fetch(
                `${backend}/channels?serverId=${encodeURIComponent(server.id)}`,
              );
              if (!cres.ok) return;
              const ch: Channel[] = await cres.json();
              map[server.id] = ch;
            } catch (e) {
              // ignore
            }
          }),
        );
        if (mounted) setChannelsByServer(map);
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Sidebar load error', e);
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, [backend]);

  return (
    <aside className="w-64 min-h-screen border-r p-4 bg-white">
      <h3 className="text-lg font-semibold mb-3">Servers</h3>
      <ul className="space-y-3">
        {servers.length === 0 && <li className="text-sm text-gray-500">No servers</li>}
        {servers.map((s) => (
          <li key={s.id}>
            <div className="font-medium">{s.name}</div>
            <ul className="ml-3 mt-2">
              {(channelsByServer[s.id] ?? []).map((c) => (
                <li key={c.id} className="text-sm">
                  <Link href={`/channels/${c.id}`}>#{c.name}</Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </aside>
  );
}
