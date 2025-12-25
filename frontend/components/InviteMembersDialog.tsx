'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { getServerMembers } from '@/lib/api/servers';
import { addChannelMember, listChannelMembers } from '@/lib/api/channels';
import type { ServerMember } from '@/lib/types';
import { Check, UserPlus, Loader2 } from 'lucide-react';

interface InviteMembersDialogProps {
  isOpen: boolean;
  onClose: () => void;
  channelId: string;
  serverId: string;
  channelName: string;
}

export function InviteMembersDialog({
  isOpen,
  onClose,
  channelId,
  serverId,
  channelName,
}: InviteMembersDialogProps) {
  const [serverMembers, setServerMembers] = useState<ServerMember[]>([]);
  const [channelMemberIds, setChannelMemberIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [addingUserId, setAddingUserId] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      // Load server members and channel members in parallel
      const [allMembers, channelMembers] = await Promise.all([
        getServerMembers(serverId),
        listChannelMembers(channelId),
      ]);

      setServerMembers(allMembers);
      setChannelMemberIds(new Set(channelMembers.map((m) => m.userId)));
    } catch (err) {
      console.error('Failed to load members:', err);
      setError(err instanceof Error ? err.message : 'Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [serverId, channelId]);

  useEffect(() => {
    if (isOpen) {
      loadMembers();
    }
  }, [isOpen, loadMembers]);

  const handleAddMember = async (userId: string) => {
    setAddingUserId(userId);
    setError('');

    try {
      await addChannelMember(channelId, userId);
      setChannelMemberIds((prev) => new Set([...prev, userId]));
    } catch (err) {
      console.error('Failed to add member:', err);
      setError(err instanceof Error ? err.message : 'Failed to add member');
    } finally {
      setAddingUserId(null);
    }
  };

  const availableMembers = serverMembers.filter((member) => !channelMemberIds.has(member.userId));

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Invite Members to #{channelName}</DialogTitle>
          <DialogDescription>
            Add server members to this private channel. They must be server members first.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
        )}

        <div className="space-y-2">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : availableMembers.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {serverMembers.length === 0 ? (
                <>
                  <p>No server members found.</p>
                  <p className="mt-1 text-xs">
                    Server members must be added first before they can join private channels.
                  </p>
                </>
              ) : channelMemberIds.size === serverMembers.length ? (
                'All server members are already in this channel'
              ) : (
                <>
                  <p>No available members to add</p>
                  <p className="mt-1 text-xs">
                    {channelMemberIds.size} of {serverMembers.length} server members already in
                    channel
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="max-h-[400px] space-y-2 overflow-y-auto">
              {availableMembers.map((member) => {
                const user = member.user;
                const isAdding = addingUserId === member.userId;
                const isAlreadyMember = channelMemberIds.has(member.userId);

                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between rounded-md border p-3 hover:bg-accent/50"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage
                          src={user?.avatarUrl}
                          alt={user?.name || user?.email || 'User'}
                        />
                        <AvatarFallback>
                          {(user?.name || user?.email || 'U').substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {user?.name || user?.email || 'Unknown User'}
                        </span>
                        <span className="text-xs text-muted-foreground">{user?.email}</span>
                      </div>
                    </div>

                    {isAlreadyMember ? (
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Check className="h-4 w-4" />
                        <span>Member</span>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleAddMember(member.userId)}
                        disabled={isAdding}
                      >
                        {isAdding ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <UserPlus className="mr-1 h-4 w-4" />
                            Add
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
