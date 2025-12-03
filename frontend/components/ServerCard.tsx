'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { Server } from '@/lib/types';
import { ServerIcon, Users, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { deleteServer } from '@/lib/api/servers';

interface ServerCardProps {
  server: Server;
  onDelete?: () => void;
}

export function ServerCard({ server, onDelete }: ServerCardProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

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
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
              <ServerIcon className="h-6 w-6 text-primary" />
            </div>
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
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>Server</span>
        </div>
      </CardContent>

      <CardFooter className="flex justify-between">
        <Button variant="outline" size="sm" onClick={handleClick}>
          View Channels
        </Button>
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
