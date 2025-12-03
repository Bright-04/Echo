'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Plus, ServerIcon, Hash } from 'lucide-react';
import { authFetch } from '@/lib/apiClient';
import { CreateChannelDialog } from './CreateChannelDialog';
import type { Channel } from '@/lib/types';

type Server = { id: string; name: string };

export default function Sidebar() {
  const router = useRouter();
  const [servers, setServers] = useState<Server[]>([]);
  const [channelsByServer, setChannelsByServer] = useState<Record<string, Channel[]>>({});
  const [createChannelDialogOpen, setCreateChannelDialogOpen] = useState(false);
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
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

  const handleChannelCreated = (channel: Channel) => {
    setChannelsByServer((prev) => ({
      ...prev,
      [channel.serverId]: [...(prev[channel.serverId] || []), channel],
    }));
    setCreateChannelDialogOpen(false);
  };

  const openCreateChannelDialog = (serverId: string) => {
    setSelectedServerId(serverId);
    setCreateChannelDialogOpen(true);
  };

  return (
    <aside className="w-64 min-h-screen border-r p-4 bg-background">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Servers</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/servers')}
          className="h-8 w-8 p-0"
          title="Browse servers"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <ul className="space-y-4">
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
          <li key={s.id} className="group">
            <div className="flex items-center justify-between mb-2">
              <div
                className="flex items-center gap-2 font-medium cursor-pointer hover:text-primary transition-colors"
                onClick={() => router.push(`/servers/${s.id}`)}
              >
                <ServerIcon className="h-4 w-4" />
                <span>{s.name}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openCreateChannelDialog(s.id)}
                className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                title="Create channel"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
            <ul className="ml-6 space-y-1">
              {(channelsByServer[s.id] ?? []).length === 0 ? (
                <li className="text-xs text-muted-foreground py-1">No channels yet</li>
              ) : (
                (channelsByServer[s.id] ?? []).map((c) => (
                  <li key={c.id} className="text-sm">
                    <Link
                      href={`/channels/${c.id}`}
                      className="flex items-center gap-2 py-1 px-2 rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                    >
                      <Hash className="h-3 w-3" />
                      {c.name}
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </li>
        ))}
      </ul>

      {/* Create Channel Dialog */}
      {selectedServerId && (
        <CreateChannelDialog
          serverId={selectedServerId}
          open={createChannelDialogOpen}
          onOpenChange={setCreateChannelDialogOpen}
          onChannelCreated={handleChannelCreated}
        />
      )}
    </aside>
  );
}
