'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Settings, Trash2, Save, ArrowLeft, Lock, Hash } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { authFetch } from '@/lib/apiClient';
import { toast } from 'sonner';
import { ErrorAlert } from '@/components/ui/error-alert';
import { MessageSkeleton } from '@/components/ui/skeleton';

type Channel = {
  id: string;
  name: string;
  serverId: string;
  isPublic: boolean;
  description?: string;
  voiceEnabled?: boolean;
  videoEnabled?: boolean;
};

export default function ChannelSettingsPage() {
  const router = useRouter();
  const params = useParams();
  const channelId = params?.channelId as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [channelName, setChannelName] = useState('');
  const [channelDescription, setChannelDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);

  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

  const loadData = useCallback(async () => {
    if (!channelId) return;

    setLoading(true);
    setError(null);

    try {
      // Load channel details
      const channelRes = await authFetch(`${backend}/channels/${channelId}`);
      if (!channelRes.ok) {
        throw new Error('Failed to load channel');
      }
      const channelData = await channelRes.json();
      setChannel(channelData);
      setChannelName(channelData.name);
      setChannelDescription(channelData.description || '');
      setVoiceEnabled(Boolean(channelData.voiceEnabled));
      setVideoEnabled(Boolean(channelData.videoEnabled));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load channel');
    } finally {
      setLoading(false);
    }
  }, [backend, channelId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveChannelName = async () => {
    if (!channelName.trim()) {
      toast.error('Channel name cannot be empty');
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch(`${backend}/channels/${channelId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: channelName,
          description: channelDescription || null,
          voiceEnabled,
          videoEnabled,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to update channel');
      }

      toast.success('Channel updated');
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update channel');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteChannel = async () => {
    try {
      const res = await authFetch(`${backend}/channels/${channelId}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        throw new Error('Failed to delete channel');
      }

      toast.success('Channel deleted');
      router.push(`/servers/${channel?.serverId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete channel');
    }
  };

  if (loading) {
    return (
      <div className="container max-w-4xl mx-auto p-6">
        <MessageSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container max-w-4xl mx-auto p-6">
        <ErrorAlert message={error} />
      </div>
    );
  }

  return (
    <div className="container max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Settings className="h-7 w-7" />
              Channel Settings
            </h1>
            <p className="text-muted-foreground flex items-center gap-2">
              {channel?.isPublic ? <Hash className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {channel?.name}
            </p>
          </div>
        </div>
      </div>

      {/* Channel Details */}
      <Card>
        <CardHeader>
          <CardTitle>Channel Details</CardTitle>
          <CardDescription>Customize this channel&apos;s information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="channelName">Name</Label>
            <Input
              id="channelName"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              placeholder="Enter channel name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="channelDescription">Description (Optional)</Label>
            <textarea
              id="channelDescription"
              value={channelDescription}
              onChange={(e) => setChannelDescription(e.target.value)}
              placeholder="What's this channel for?"
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground">
              {channelDescription.length}/500 characters
            </p>
          </div>
          <Button onClick={handleSaveChannelName} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </CardContent>
      </Card>

      {/* Channel Features */}
      <Card>
        <CardHeader>
          <CardTitle>Channel Features</CardTitle>
          <CardDescription>
            {channel?.isPublic
              ? 'This is a public channel - all server members can access it'
              : 'This is a private channel - only invited members can access it'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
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
              className={`${voiceEnabled ? 'bg-primary' : 'bg-input'} relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
            >
              <span
                className={`${voiceEnabled ? 'translate-x-6' : 'translate-x-1'} inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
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
              className={`${videoEnabled ? 'bg-primary' : 'bg-input'} relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
            >
              <span
                className={`${videoEnabled ? 'translate-x-6' : 'translate-x-1'} inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
              />
            </button>
          </div>

          <div className="text-sm text-muted-foreground">
            {channel?.isPublic ? (
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4" />
                <span>Public Channel</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                <span>Private Channel</span>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSaveChannelName} disabled={saving}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? 'Saving...' : 'Save Feature Changes'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-red-200 dark:border-red-900">
        <CardHeader>
          <CardTitle className="text-red-600 dark:text-red-400">Danger Zone</CardTitle>
          <CardDescription>Irreversible and destructive actions</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Channel
          </Button>
        </CardContent>
      </Card>

      {/* Delete Channel Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>#{channel?.name}</strong> and all its messages.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteChannel}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete Channel
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
