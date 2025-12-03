'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Plus, ServerIcon } from 'lucide-react';
import { authFetch } from '@/lib/apiClient';

type Server = { id: string; name: string };
type Channel = { id: string; serverId: string; name: string };

export default function Sidebar() {
  const router = useRouter();
  const [servers, setServers] = useState<Server[]>([]);
  const [channelsByServer, setChannelsByServer] = useState<Record<string, Channel[]>>({});
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        const sres = await authFetch(`${backend}/servers`);
        if (!sres.ok) return;
        const sv: Server[] = await sres.json();
        if (!mounted) return;
        setServers(sv);

        // Load channels for each server (small scale - OK for MVP)
        const map: Record<string, Channel[]> = {};
        await Promise.all(
          sv.map(async (server) => {
            try {
              const cres = await authFetch(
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
    <aside className="w-64 min-h-screen border-r p-4 bg-background">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Servers</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/servers')}
          className="h-8 w-8 p-0"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <ul className="space-y-3">
        {servers.length === 0 && (
          <li className="text-sm text-muted-foreground py-4 text-center">
            <ServerIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No servers yet</p>
            <Button
              variant="link"
              size="sm"
              onClick={() => router.push('/servers')}
              className="mt-2"
            >
              Browse servers
            </Button>
          </li>
        )}
        {servers.map((s) => (
          <li key={s.id}>
            <div className="font-medium flex items-center gap-2">
              <ServerIcon className="h-4 w-4" />
              {s.name}
            </div>
            <ul className="ml-6 mt-2 space-y-1">
              {(channelsByServer[s.id] ?? []).map((c) => (
                <li key={c.id} className="text-sm">
                  <Link href={`/channels/${c.id}`} className="hover:text-primary transition-colors">
                    #{c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </aside>
  );
}
