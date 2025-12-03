'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getServers } from '@/lib/api/servers';
import type { Server } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { ServerCard } from '@/components/ServerCard';
import { CreateServerDialog } from '@/components/CreateServerDialog';
import { Loader2, Plus, ServerIcon } from 'lucide-react';

export default function ServersPage() {
  const [servers, setServers] = useState<Server[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const router = useRouter();

  const loadServers = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getServers();
      setServers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load servers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServers();
  }, []);

  const handleServerCreated = (server: Server) => {
    setServers((prev) => [server, ...prev]);
    setCreateDialogOpen(false);
    // Navigate to the server's first channel or server page
    router.push(`/channels`);
  };

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold text-foreground mb-2">Your Servers</h1>
            <p className="text-muted-foreground">Create or join servers to start collaborating</p>
          </div>
          <Button onClick={() => setCreateDialogOpen(true)} size="lg">
            <Plus className="mr-2 h-5 w-5" />
            Create Server
          </Button>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-destructive/10 border border-destructive rounded-lg p-4 mb-6">
            <p className="text-destructive font-medium">{error}</p>
            <Button variant="outline" size="sm" onClick={loadServers} className="mt-2">
              Try Again
            </Button>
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
            <div className="flex gap-4">
              <Button onClick={() => setCreateDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Server
              </Button>
              <Button variant="outline" onClick={() => router.push('/join')}>
                Join Server
              </Button>
            </div>
          </div>
        )}

        {/* Server Grid */}
        {!loading && !error && servers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {servers.map((server) => (
              <ServerCard key={server.id} server={server} onDelete={loadServers} />
            ))}
          </div>
        )}

        {/* Create Server Dialog */}
        <CreateServerDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          onServerCreated={handleServerCreated}
        />
      </div>
    </div>
  );
}
