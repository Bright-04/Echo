'use client';

import React, { useEffect, useState } from 'react';

// Prevent static page generation - this page requires runtime data
export const dynamic = 'force-dynamic';
import { useRouter } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';
import { toast } from 'sonner';
import { getServers } from '@/lib/api/servers';
import type { Server } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { ServerCard } from '@/components/ServerCard';
import { CreateServerDialog } from '@/components/CreateServerDialog';
import { ServerInviteDialog } from '@/components/ServerInviteDialog';
import { Loader2, Plus, ServerIcon, LogIn, UserPlus } from 'lucide-react';

export default function ServersPage() {
  const { data: session, status } = useSession();
  const [servers, setServers] = useState<Server[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [selectedServerId, setSelectedServerId] = useState<string>('');
  const [selectedServerName, setSelectedServerName] = useState<string>('');
  const router = useRouter();

  const loadServers = async () => {
    const startTime = Date.now();
    try {
      setLoading(true);
      setError(null);
      const data = await getServers();

      // Ensure minimum loading time of 800ms for better UX
      const elapsed = Date.now() - startTime;
      if (elapsed < 800) {
        await new Promise((resolve) => setTimeout(resolve, 800 - elapsed));
      }

      setServers(data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load servers';
      // eslint-disable-next-line no-console
      console.error('Failed to load servers:', err);
      setError(errorMessage);

      if (errorMessage.includes('401') || errorMessage.includes('Authentication')) {
        toast.error('Session expired', {
          description: 'Please sign in again to continue.',
          action: {
            label: 'Sign In',
            onClick: () => signIn(),
          },
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') {
      loadServers();
    } else if (status === 'loading') {
      setLoading(true);
    } else {
      setLoading(false);
    }
  }, [status]);

  const handleServerCreated = (server: Server) => {
    setServers((prev) => [server, ...prev]);
    setCreateDialogOpen(false);

    // Show invite dialog after server creation (Discord-like UX)
    toast.success('Server created!', {
      description: 'Invite people to join your server',
      action: {
        label: 'Invite People',
        onClick: () => {
          setSelectedServerId(server.id);
          setSelectedServerName(server.name);
          setInviteDialogOpen(true);
        },
      },
    });

    // Navigate to channels after a short delay
    setTimeout(() => {
      router.push(`/channels`);
    }, 1000);
  };

  const handleInviteClick = (serverId: string, serverName: string) => {
    setSelectedServerId(serverId);
    setSelectedServerName(serverName);
    setInviteDialogOpen(true);
  };

  // Show unauthenticated state
  if (status === 'unauthenticated') {
    return (
      <div className="min-h-screen bg-background p-8">
        <div className="max-w-6xl mx-auto flex flex-col items-center justify-center py-20 text-center">
          <LogIn className="h-16 w-16 text-muted-foreground mb-4" />
          <h2 className="text-2xl font-semibold mb-2">Sign in required</h2>
          <p className="text-muted-foreground mb-6 max-w-md">
            You need to sign in to view and manage your servers.
          </p>
          <Button onClick={() => signIn()} size="lg">
            <LogIn className="mr-2 h-4 w-4" />
            Sign In
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold text-foreground mb-2">Your Servers</h1>
            <p className="text-muted-foreground">Create or join servers to start collaborating</p>
          </div>
          <Button onClick={() => setCreateDialogOpen(true)} size="lg" disabled={!session?.user}>
            <Plus className="mr-2 h-5 w-5" />
            Create Server
          </Button>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-destructive/10 border border-destructive rounded-lg p-4 mb-6">
            <p className="text-destructive font-medium">{error}</p>
            {error.includes('Authentication') && (
              <p className="text-sm text-muted-foreground mt-2">
                Try signing out and signing back in. Check the browser console for more details.
              </p>
            )}
            <div className="flex gap-2 mt-3">
              <Button variant="outline" size="sm" onClick={loadServers}>
                Try Again
              </Button>
              {error.includes('Authentication') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    window.location.href = '/api/auth/token';
                  }}
                >
                  Check Token
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && servers.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <ServerIcon className="h-16 w-16 text-muted-foreground mb-4" />
            <h2 className="text-2xl font-semibold mb-2">No servers yet</h2>
            <p className="text-muted-foreground mb-6 max-w-md">
              Create your first server to start collaborating with your team, or join an existing
              server with an invite link.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Button onClick={() => setCreateDialogOpen(true)} size="lg">
                <Plus className="mr-2 h-5 w-5" />
                Create Server
              </Button>
              <Button variant="default" size="lg" onClick={() => router.push('/join')}>
                <UserPlus className="mr-2 h-5 w-5" />
                Join with Invite
              </Button>
            </div>
          </div>
        )}

        {/* Server Grid */}
        {!loading && !error && servers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {servers.map((server) => (
              <ServerCard
                key={server.id}
                server={server}
                onDelete={loadServers}
                onInvite={handleInviteClick}
              />
            ))}
          </div>
        )}

        {/* Create Server Dialog */}
        <CreateServerDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          onServerCreated={handleServerCreated}
        />

        {/* Server Invite Dialog */}
        {selectedServerId && (
          <ServerInviteDialog
            serverId={selectedServerId}
            serverName={selectedServerName}
            isOpen={inviteDialogOpen}
            onClose={() => setInviteDialogOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
