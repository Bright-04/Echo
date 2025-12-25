'use client';

import React, { useState, useEffect } from 'react';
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
import { updateChannel } from '@/lib/api/channels';
import type { Channel } from '@/lib/types';
import { Loader2, AlertCircle, Settings } from 'lucide-react';

interface ChannelSettingsProps {
  channel: Channel;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChannelUpdated?: (channel: Channel) => void;
}

export function ChannelSettings({
  channel,
  open,
  onOpenChange,
  onChannelUpdated,
}: ChannelSettingsProps) {
  const [name, setName] = useState(channel.name);
  const [description, setDescription] = useState(channel.description || '');
  const [voiceEnabled, setVoiceEnabled] = useState(channel.voiceEnabled || false);
  const [videoEnabled, setVideoEnabled] = useState(channel.videoEnabled || false);
  const [isPublic, setIsPublic] = useState(channel.isPublic ?? true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(channel.name);
      setDescription(channel.description || '');
      setVoiceEnabled(channel.voiceEnabled || false);
      setVideoEnabled(channel.videoEnabled || false);
      setIsPublic(channel.isPublic ?? true);
      setError(null);
    }
  }, [open, channel]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Channel name is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const updated = await updateChannel(channel.id, {
        name: name.trim(),
        description: description.trim() || undefined,
        voiceEnabled,
        videoEnabled,
        isPublic,
      });
      onChannelUpdated?.(updated);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update channel');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Channel Settings
          </DialogTitle>
          <DialogDescription>
            Update channel settings, including voice and video features.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Channel name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
                disabled={loading}
                autoComplete="off"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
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

            <div className="space-y-3">
              <Label>Channel features</Label>
              <div className="flex items-center justify-between rounded-lg border border-input p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="voiceEnabled" className="font-normal cursor-pointer">
                    Voice chat
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {voiceEnabled ? 'Members can join voice calls' : 'Voice chat disabled'}
                  </p>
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
                  <p className="text-xs text-muted-foreground">
                    {videoEnabled ? 'Members can share video' : 'Video chat disabled'}
                  </p>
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

              <div className="flex items-center justify-between rounded-lg border border-input p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="isPublic" className="font-normal cursor-pointer">
                    Channel visibility
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {isPublic ? 'Public - All server members can see' : 'Private - Invite only'}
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
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
