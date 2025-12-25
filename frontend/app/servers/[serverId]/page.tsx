'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getServerById } from '@/lib/api/servers';
import { getChannelsByServer } from '@/lib/api/channels';
import type { Server, Channel } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { CreateChannelDialog } from '@/components/CreateChannelDialog';
import { Loader2, Plus, Hash, AlertCircle, ArrowLeft, ServerIcon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export default function ServerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const serverId = params.serverId as string;

  const [server, setServer] = useState<Server | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const loadServerData = useCallback(async () => {
    const startTime = Date.now();
    try {
      setLoading(true);
      setError(null);
      const [serverData, channelsData] = await Promise.all([
        getServerById(serverId),
        getChannelsByServer(serverId),
      ]);

      // Ensure minimum loading time of 800ms for better UX
      const elapsed = Date.now() - startTime;
      if (elapsed < 800) {
        await new Promise((resolve) => setTimeout(resolve, 800 - elapsed));
      }

      setServer(serverData);
      setChannels(channelsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load server data');
    } finally {
      setLoading(false);
    }
  }, [serverId]);

  useEffect(() => {
    if (serverId) {
      loadServerData();
    }
  }, [serverId, loadServerData]);

  const handleChannelCreated = (channel: Channel) => {
    setChannels((prev) => [...prev, channel]);
    setCreateDialogOpen(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading server...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Error
            </CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push('/servers')} variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Servers
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!server) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Server not found</CardTitle>
            <CardDescription>
              The server you&apos;re looking for doesn&apos;t exist.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push('/servers')} variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Servers
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <Button variant="ghost" onClick={() => router.push('/servers')} className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Servers
          </Button>
          <div className="flex items-center justify-between">
            <div className="flex items-start gap-3">
              <Avatar className="h-10 w-10 rounded-md mt-1">
                <AvatarImage src={server.iconUrl || undefined} alt={server.name} />
                <AvatarFallback className="rounded-md bg-primary/10">
                  <ServerIcon className="h-5 w-5 text-primary" />
                </AvatarFallback>
              </Avatar>
              <div>
                <h1 className="text-4xl font-bold text-foreground mb-2">{server.name}</h1>
                {server.description ? (
                  <p className="text-muted-foreground max-w-2xl">{server.description}</p>
                ) : (
                  <p className="text-muted-foreground">
                    Manage channels and settings for your server
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Channels Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Channels</CardTitle>
                <CardDescription>
                  {channels.length === 0
                    ? 'No channels yet. Create your first channel.'
                    : `${channels.length} channel${channels.length !== 1 ? 's' : ''}`}
                </CardDescription>
              </div>
              <Button onClick={() => setCreateDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Channel
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {channels.length === 0 ? (
              <div className="text-center py-12">
                <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
                  <Hash className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground mb-4">
                  Channels help organize conversations in your server
                </p>
                <Button onClick={() => setCreateDialogOpen(true)} variant="outline">
                  <Plus className="mr-2 h-4 w-4" />
                  Create your first channel
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {channels.map((channel) => (
                  <div
                    key={channel.id}
                    onClick={() => router.push(`/channels/${channel.id}`)}
                    className="flex items-center gap-3 p-3 rounded-lg hover:bg-accent cursor-pointer transition-colors"
                  >
                    <div className="flex-shrink-0">
                      <Hash className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">{channel.name}</p>
                      <p className="text-sm text-muted-foreground">
                        Created {new Date(channel.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Channel Dialog */}
        <CreateChannelDialog
          serverId={serverId}
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          onChannelCreated={handleChannelCreated}
        />
      </div>
    </div>
  );
}
