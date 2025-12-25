'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useSession, signIn, signOut } from 'next-auth/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Plus, ServerIcon, Hash, User, LogOut, Lock, UserPlus, Phone, Video } from 'lucide-react';
import { authFetch } from '@/lib/apiClient';
import { CreateChannelDialog } from './CreateChannelDialog';
import { ServerInviteDialog } from './ServerInviteDialog';
import { PresenceBadge } from './PresenceBadge';
import type { Channel } from '@/lib/types';

type Server = { id: string; name: string; iconUrl?: string };

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const [servers, setServers] = useState<Server[]>([]);
  const [channelsByServer, setChannelsByServer] = useState<Record<string, Channel[]>>({});
  const [createChannelDialogOpen, setCreateChannelDialogOpen] = useState(false);
  const [serverInviteDialogOpen, setServerInviteDialogOpen] = useState(false);
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [selectedServerName, setSelectedServerName] = useState<string>('');
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

  const loadServersAndChannels = useCallback(async () => {
    // Only load servers if user is authenticated
    if (!session?.user) {
      setServers([]);
      setChannelsByServer({});
      return;
    }

    try {
      const sres = await authFetch(`${backend}/servers`);
      if (!sres.ok) {
        if (sres.status === 401) {
          toast.error('Session expired', {
            description: 'Please sign out and sign back in to continue.',
            action: {
              label: 'Sign Out',
              onClick: () => signOut(),
            },
          });
        }
        return;
      }
      const sv: Server[] = await sres.json();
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
      setChannelsByServer(map);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('Sidebar load error', e);
      if (e instanceof Error && e.message.includes('401')) {
        toast.error('Authentication failed', {
          description: 'Your session may have expired. Please sign in again.',
          action: {
            label: 'Sign In',
            onClick: () => signIn(),
          },
        });
      }
    }
  }, [backend, session]);

  useEffect(() => {
    // Defer to avoid calling setState during effect setup
    queueMicrotask(() => loadServersAndChannels());
  }, [loadServersAndChannels]);

  // Expose refresh function globally for dialogs
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__refreshSidebar = loadServersAndChannels;
    }
    return () => {
      if (typeof window !== 'undefined') {
        delete window.__refreshSidebar;
      }
    };
  }, [loadServersAndChannels]);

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

  const getInitials = (name?: string | null, email?: string | null) => {
    if (name) {
      const parts = name.split(' ');
      if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      }
      return name.substring(0, 2).toUpperCase();
    }
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    return 'U';
  };

  // Determine active server and channel from pathname
  const activeServerId = pathname?.match(/\/servers\/([^/]+)/)?.[1];
  const activeChannelId = pathname?.match(/\/channels\/([^/]+)/)?.[1];

  // Find active server from active channel
  const activeChannelServerId = activeChannelId
    ? Object.entries(channelsByServer).find(([, channels]) =>
        channels.some((c) => c.id === activeChannelId),
      )?.[0]
    : null;

  return (
    <aside className="w-64 h-screen border-r flex flex-col bg-background sticky top-0 overflow-hidden">
      {/* Brand / Home Link */}
      <div className="px-4 py-3 border-b flex-shrink-0">
        <Link href="/" aria-label="Go to Echo homepage" className="inline-flex items-center gap-2">
          <span className="text-2xl font-black tracking-widest select-none bg-clip-text text-transparent bg-gradient-to-r from-primary to-indigo-500">
            ECHO
          </span>
        </Link>
      </div>
      {/* User Profile Section */}
      <div className="p-4 border-b flex-shrink-0">
        {session?.user ? (
          <div className="flex items-center gap-3 mb-3">
            <div className="relative w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              {session.user.image ? (
                <img
                  src={session.user.image}
                  alt="Avatar"
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <span className="text-sm font-semibold text-primary">
                  {getInitials(session.user.name, session.user.email)}
                </span>
              )}
              {/* Real presence status */}
              <div className="absolute -bottom-0.5 -right-0.5">
                <PresenceBadge userId={session.user.id as string} />
              </div>
            </div>
            <div
              className="flex-1 min-w-0"
              title={`${session.user.name || session.user.email}\n${session.user.email}`}
            >
              <p className="text-sm font-medium truncate">
                {session.user.name || session.user.email}
              </p>
              <PresenceBadge userId={session.user.id as string} showText className="text-xs" />
            </div>
          </div>
        ) : (
          <div className="mb-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/signin')}
              className="w-full"
            >
              Sign In
            </Button>
          </div>
        )}
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/profile')}
            className="flex-1 hover:bg-accent"
            title="View profile and settings"
            disabled={!session?.user}
          >
            <User className="h-4 w-4" />
            <span className="sr-only">Profile</span>
          </Button>
          {session?.user && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => signOut()}
              className="flex-1 hover:bg-destructive/10 hover:text-destructive"
              title="Sign out of your account"
            >
              <LogOut className="h-4 w-4" />
              <span className="sr-only">Sign Out</span>
            </Button>
          )}
        </div>
      </div>

      {/* Servers Section */}
      <div className="flex-1 overflow-y-auto p-4">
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
          {servers.map((s) => {
            const isActiveServer = activeServerId === s.id || activeChannelServerId === s.id;
            return (
              <li key={s.id} className="group">
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`flex items-center gap-2 font-medium cursor-pointer hover:text-primary transition-colors ${
                      isActiveServer ? 'text-primary font-semibold' : ''
                    }`}
                    onClick={() => router.push(`/servers/${s.id}`)}
                  >
                    <Avatar className="h-6 w-6 rounded-md">
                      <AvatarImage src={s.iconUrl || undefined} alt={s.name} />
                      <AvatarFallback className="rounded-md bg-primary/10">
                        <ServerIcon className="h-3 w-3 text-primary" />
                      </AvatarFallback>
                    </Avatar>
                    <span>{s.name}</span>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => router.push(`/servers/${s.id}/settings`)}
                      className="h-6 w-6 p-0"
                      title="Server settings"
                    >
                      <svg
                        className="h-3 w-3"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                      </svg>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedServerId(s.id);
                        setSelectedServerName(s.name);
                        setServerInviteDialogOpen(true);
                      }}
                      className="h-6 w-6 p-0"
                      title="Invite people to server"
                    >
                      <UserPlus className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openCreateChannelDialog(s.id)}
                      className="h-6 w-6 p-0"
                      title="Create channel"
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <ul className="ml-6 space-y-1">
                  {(channelsByServer[s.id] ?? []).length === 0 ? (
                    <li className="text-xs text-muted-foreground py-1">No channels yet</li>
                  ) : (
                    (channelsByServer[s.id] ?? []).map((c) => {
                      const isActiveChannel = activeChannelId === c.id;
                      const isPrivate = c.isPublic === false;
                      const hasVoice = c.voiceEnabled;
                      const hasVideo = c.videoEnabled;
                      return (
                        <li key={c.id} className="text-sm">
                          <Link
                            href={`/channels/${c.id}`}
                            className={`flex items-center gap-2 py-1 px-2 rounded hover:bg-accent hover:text-accent-foreground transition-colors ${
                              isActiveChannel
                                ? 'bg-accent text-accent-foreground font-medium border-l-2 border-primary'
                                : ''
                            }`}
                          >
                            {hasVideo ? (
                              <Video className="h-3 w-3 flex-shrink-0 text-primary" />
                            ) : hasVoice ? (
                              <Phone className="h-3 w-3 flex-shrink-0 text-primary" />
                            ) : isPrivate ? (
                              <Lock className="h-3 w-3 flex-shrink-0" />
                            ) : (
                              <Hash className="h-3 w-3 flex-shrink-0" />
                            )}
                            <span className="truncate">{c.name}</span>
                          </Link>
                        </li>
                      );
                    })
                  )}
                </ul>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Create Channel Dialog */}
      {selectedServerId && (
        <>
          <CreateChannelDialog
            serverId={selectedServerId}
            open={createChannelDialogOpen}
            onOpenChange={setCreateChannelDialogOpen}
            onChannelCreated={handleChannelCreated}
          />
          <ServerInviteDialog
            serverId={selectedServerId}
            serverName={selectedServerName}
            isOpen={serverInviteDialogOpen}
            onClose={() => setServerInviteDialogOpen(false)}
          />
        </>
      )}
    </aside>
  );
}
