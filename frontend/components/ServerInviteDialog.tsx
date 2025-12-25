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
import { createInvite, getServerInvites, deleteInvite } from '@/lib/api/servers';
import type { ServerInvite } from '@/lib/types';
import { Loader2, Copy, Check, Trash2, AlertCircle, Users } from 'lucide-react';

interface ServerInviteDialogProps {
  serverId: string;
  serverName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ServerInviteDialog({
  serverId,
  serverName,
  isOpen,
  onClose,
}: ServerInviteDialogProps) {
  const open = isOpen;
  const onOpenChange = (newOpen: boolean) => {
    if (!newOpen) onClose();
  };

  const [invites, setInvites] = useState<ServerInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [maxUses, setMaxUses] = useState('0');

  const loadInvites = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getServerInvites(serverId);
      setInvites(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invites');
    } finally {
      setLoading(false);
    }
  }, [serverId]);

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
      await createInvite(serverId, { maxUses: uses > 0 ? uses : undefined });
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
      await deleteInvite(code);
      await loadInvites();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke invite');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Invite to {serverName}
          </DialogTitle>
          <DialogDescription>
            Create invite links to allow others to join this server. Once they join the server, you
            can add them to specific channels.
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
            <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-md">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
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
              <div className="text-center py-8 text-sm text-muted-foreground bg-muted/50 rounded-md">
                <p className="mb-2">No active invites.</p>
                <p className="text-xs">Create one above to invite new members to your server.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {invites.map((invite) => (
                  <div
                    key={invite.code}
                    className="flex items-center gap-2 p-3 border rounded-md bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-mono font-semibold truncate">{invite.code}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Uses: {invite.usesCount}/{invite.maxUses || '∞'}
                        {invite.expiresAt &&
                          ` • Expires: ${new Date(invite.expiresAt).toLocaleDateString()}`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleCopyInvite(invite.code)}
                      title="Copy invite link"
                      className="flex-shrink-0"
                    >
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
                      title="Revoke invite"
                      className="flex-shrink-0 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-md p-3 text-sm">
            <p className="font-medium text-blue-900 dark:text-blue-100 mb-1">💡 How it works</p>
            <ol className="text-blue-800 dark:text-blue-200 text-xs space-y-1 ml-4 list-decimal">
              <li>Create an invite link above</li>
              <li>Share the link with people you want to invite</li>
              <li>They&apos;ll join the server and have access to public channels</li>
              <li>Use &quot;Add Members&quot; in private channels to grant specific access</li>
            </ol>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
