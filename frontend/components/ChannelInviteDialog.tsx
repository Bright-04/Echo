'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createChannelInvite,
  listChannelInvites,
  revokeChannelInvite,
  type ChannelInvite,
} from '@/lib/api/channels';
import { Loader2, Copy, Check, Trash2, AlertCircle } from 'lucide-react';

interface ChannelInviteDialogProps {
  channelId: string;
  channelName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ChannelInviteDialog({
  channelId,
  channelName,
  isOpen,
  onClose,
}: ChannelInviteDialogProps) {
  const open = isOpen;
  const onOpenChange = (newOpen: boolean) => {
    if (!newOpen) onClose();
  };
  const [invites, setInvites] = useState<ChannelInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [maxUses, setMaxUses] = useState('0');

  const loadInvites = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await listChannelInvites(channelId);
      setInvites(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invites');
    } finally {
      setLoading(false);
    }
  }, [channelId]);

  useEffect(() => {
    if (open) {
      loadInvites();
    }
  }, [open, loadInvites]);

  const handleCreateInvite = async () => {
    try {
      setCreating(true);
      setError(null);
      const uses = parseInt(maxUses);
      await createChannelInvite(channelId, uses > 0 ? uses : undefined);
      await loadInvites();
      setMaxUses('0');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create invite');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyInvite = async (code: string) => {
    const inviteUrl = `${window.location.origin}/join/${code}`;
    await navigator.clipboard.writeText(inviteUrl);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleRevokeInvite = async (code: string) => {
    try {
      await revokeChannelInvite(channelId, code);
      await loadInvites();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke invite');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle>Invite to #{channelName}</DialogTitle>
          <DialogDescription>
            Create invite links to allow others to join this private channel.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Create new invite */}
          <div className="space-y-2">
            <Label htmlFor="maxUses">Max uses (0 = unlimited)</Label>
            <div className="flex gap-2">
              <Input
                id="maxUses"
                type="number"
                min="0"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                disabled={creating}
                placeholder="0"
                className="flex-1"
              />
              <Button onClick={handleCreateInvite} disabled={creating}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Invite
              </Button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              <span>{error}</span>
            </div>
          )}

          {/* Existing invites */}
          <div className="space-y-2">
            <Label>Active Invites</Label>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : invites.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No active invites. Create one to get started.
              </p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {invites.map((invite) => (
                  <div
                    key={invite.code}
                    className="flex items-center gap-2 p-3 border rounded-md bg-muted/50"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-mono truncate">{invite.code}</p>
                      <p className="text-xs text-muted-foreground">
                        Uses: {invite.uses}/{invite.maxUses || '∞'} • Created by{' '}
                        {invite.creator?.username || 'Unknown'}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => handleCopyInvite(invite.code)}>
                      {copiedCode === invite.code ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRevokeInvite(invite.code)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
