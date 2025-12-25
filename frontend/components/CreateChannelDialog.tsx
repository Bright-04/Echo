'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createChannel } from '@/lib/api/channels';
import type { Channel } from '@/lib/types';
import { Loader2, AlertCircle } from 'lucide-react';

interface CreateChannelDialogProps {
  serverId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChannelCreated?: (channel: Channel) => void;
}

export function CreateChannelDialog({
  serverId,
  open,
  onOpenChange,
  onChannelCreated,
}: CreateChannelDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Channel name is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const channel = await createChannel(
        serverId,
        name.trim(),
        'text',
        isPublic,
        description.trim() || undefined,
        voiceEnabled,
        videoEnabled,
      );
      setName('');
      setDescription('');
      setIsPublic(true);
      setVoiceEnabled(false);
      setVideoEnabled(false);
      onChannelCreated?.(channel);
      onOpenChange(false);

      // Trigger refresh on /channels page if it's open
      if (typeof window !== 'undefined' && window.__refreshChannelsList) {
        window.__refreshChannelsList();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create channel');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!loading) {
      onOpenChange(newOpen);
      if (!newOpen) {
        setName('');
        setDescription('');
        setIsPublic(true);
        setVoiceEnabled(false);
        setVideoEnabled(false);
        setError(null);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create Channel</DialogTitle>
          <DialogDescription>
            Add a new channel to your server. You can enable voice/video features anytime.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Channel name</Label>
              <Input
                id="name"
                placeholder="general"
                value={name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
                disabled={loading}
                autoComplete="off"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What's this channel for?"
                disabled={loading}
                className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">{description.length}/500 characters</p>
            </div>
            <div className="grid gap-3">
              <Label>Channel features</Label>
              <div className="flex items-center justify-between rounded-lg border border-input p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="voiceEnabled" className="font-normal cursor-pointer">
                    Voice chat
                  </Label>
                  <p className="text-xs text-muted-foreground">Allow members to join voice calls</p>
                </div>
                <button
                  type="button"
                  id="voiceEnabled"
                  role="switch"
                  aria-checked={voiceEnabled}
                  onClick={() => setVoiceEnabled(!voiceEnabled)}
                  disabled={loading}
                  className={`${
                    voiceEnabled ? 'bg-primary' : 'bg-input'
                  } relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <span
                    className={`${
                      voiceEnabled ? 'translate-x-6' : 'translate-x-1'
                    } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-input p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="videoEnabled" className="font-normal cursor-pointer">
                    Video chat
                  </Label>
                  <p className="text-xs text-muted-foreground">Allow members to share video</p>
                </div>
                <button
                  type="button"
                  id="videoEnabled"
                  role="switch"
                  aria-checked={videoEnabled}
                  onClick={() => setVideoEnabled(!videoEnabled)}
                  disabled={loading}
                  className={`${
                    videoEnabled ? 'bg-primary' : 'bg-input'
                  } relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <span
                    className={`${
                      videoEnabled ? 'translate-x-6' : 'translate-x-1'
                    } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                  />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-input p-3">
              <div className="space-y-0.5">
                <Label htmlFor="isPublic" className="font-normal cursor-pointer">
                  Channel visibility
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isPublic
                    ? 'Public - All server members can see this channel'
                    : 'Private - Only invited members can access'}
                </p>
              </div>
              <button
                type="button"
                id="isPublic"
                role="switch"
                aria-checked={isPublic}
                onClick={() => setIsPublic(!isPublic)}
                disabled={loading}
                className={`${
                  isPublic ? 'bg-primary' : 'bg-input'
                } relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <span
                  className={`${
                    isPublic ? 'translate-x-6' : 'translate-x-1'
                  } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                />
              </button>
            </div>
            {error && (
              <div className="flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                <span>{error}</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Channel
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
