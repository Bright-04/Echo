'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { VoiceChannelView } from '@/components/VoiceChannelView';
import { authFetch } from '@/lib/apiClient';
import { MessageSkeleton } from '@/components/ui/skeleton';
import { ErrorAlert } from '@/components/ui/error-alert';

type Channel = {
  id: string;
  name: string;
  voiceEnabled?: boolean;
  videoEnabled?: boolean;
};

export default function VoicePage() {
  const router = useRouter();
  const params = useParams();
  const channelId = params?.channelId as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [channel, setChannel] = useState<Channel | null>(null);

  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

  useEffect(() => {
    const loadChannel = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await authFetch(`${backend}/channels/${channelId}`);
        if (!res.ok) {
          throw new Error('Failed to load channel');
        }

        const data = await res.json();

        // Check if voice/video is enabled
        if (!data.voiceEnabled && !data.videoEnabled) {
          throw new Error('Voice and video are not enabled for this channel');
        }

        setChannel(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load channel');
      } finally {
        setLoading(false);
      }
    };

    if (channelId) {
      loadChannel();
    }
  }, [channelId, backend]);

  if (loading) {
    return (
      <div className="container max-w-4xl mx-auto p-6">
        <MessageSkeleton />
      </div>
    );
  }

  if (error || !channel) {
    return (
      <div className="container max-w-4xl mx-auto p-6">
        <ErrorAlert message={error || 'Channel not found'} />
      </div>
    );
  }

  return (
    <VoiceChannelView
      channelId={channelId}
      channelName={channel.name}
      isVideoChannel={Boolean(channel.videoEnabled)}
      onLeave={() => router.push(`/channels/${channelId}`)}
    />
  );
}
