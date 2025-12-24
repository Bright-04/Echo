'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { Server } from '@/lib/types';
import { ServerIcon, Users, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { deleteServer } from '@/lib/api/servers';

interface ServerCardProps {
  server: Server;
  onDelete?: () => void;
  onInvite?: (serverId: string, serverName: string) => void;
}

export function ServerCard({ server, onDelete, onInvite }: ServerCardProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  const handleInvite = (e: React.MouseEvent) => {
    e.stopPropagation();
    onInvite?.(server.id, server.name);
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (
      !confirm(`Are you sure you want to delete "${server.name}"? This action cannot be undone.`)
    ) {
      return;
    }

    try {
      setDeleting(true);
      await deleteServer(server.id);
      onDelete?.();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete server');
    } finally {
      setDeleting(false);
    }
  };

  const handleClick = () => {
    // Navigate to server detail page
    router.push(`/servers/${server.id}`);
  };

  return (
    <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={handleClick}>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="w-12 h-12 rounded-lg">
              <AvatarImage src={server.iconUrl || undefined} alt={server.name} />
              <AvatarFallback className="rounded-lg bg-primary/10">
                <ServerIcon className="h-6 w-6 text-primary" />
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-xl">{server.name}</CardTitle>
              <CardDescription className="mt-1">
                Created {new Date(server.createdAt).toLocaleDateString()}
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {server.description ? (
          <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{server.description}</p>
        ) : (
          <p className="text-sm text-muted-foreground italic mb-3">No description</p>
        )}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>Server</span>
        </div>
      </CardContent>

      <CardFooter className="flex justify-between">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleClick}>
            View Channels
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={handleInvite}
            title="Invite people to this server"
          >
            <UserPlus className="h-4 w-4 mr-2" />
            Invite
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/servers/${server.id}/settings`);
            }}
            title="Server settings"
          >
            Settings
          </Button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDelete}
          disabled={deleting}
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </CardFooter>
    </Card>
  );
}
