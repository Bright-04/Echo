'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { getInvite, joinServerViaInvite } from '@/lib/api/servers';
import { joinChannelViaInvite } from '@/lib/api/channels';
import type { ServerInvite, Channel } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Loader2, ServerIcon, CheckCircle2, XCircle, Clock, Users, Hash, Lock } from 'lucide-react';

export default function JoinServerPage() {
  const params = useParams();
  const router = useRouter();
  const code = params?.code as string;

  const [invite, setInvite] = useState<ServerInvite | null>(null);
  const [channelInfo, setChannelInfo] = useState<{ channel: Channel } | null>(null);
  const [inviteType, setInviteType] = useState<'server' | 'channel' | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!code) return;

    const loadInvite = async () => {
      try {
        setLoading(true);
        setError(null);

        // Try server invite first
        try {
          const data = await getInvite(code);
          setInvite(data);
          setInviteType('server');
          return;
        } catch (serverErr) {
          // Server invite failed, try channel invite
          // Channel invites don't have a preview endpoint, so we'll detect on join
          setInviteType('channel');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invite not found or expired');
      } finally {
        setLoading(false);
      }
    };

    loadInvite();
  }, [code]);

  const handleJoin = async () => {
    if (!code) return;

    try {
      setJoining(true);
      setError(null);

      if (inviteType === 'server') {
        await joinServerViaInvite(code);
        setSuccess(true);
        setTimeout(() => {
          router.push('/servers');
        }, 2000);
      } else {
        // Channel invite
        const result = await joinChannelViaInvite(code);
        setChannelInfo(result);
        setSuccess(true);
        setTimeout(() => {
          router.push(`/channels/${result.channel.id}`);
        }, 2000);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to join';
      setError(errorMessage);

      // If channel invite fails, it might be because user is not a server member
      if (errorMessage.includes('not a member of this server')) {
        setError('You must join the server first before accessing this private channel.');
      }
    } finally {
      setJoining(false);
    }
  };

  const isExpired = invite?.expiresAt && new Date(invite.expiresAt) < new Date();
  const isMaxUsesReached = invite?.maxUses && invite.usesCount >= invite.maxUses;
  const canJoin = !isExpired && !isMaxUsesReached;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Loading State */}
        {loading && (
          <Card>
            <CardContent className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Error State */}
        {!loading && error && !invite && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-lg bg-destructive/10 flex items-center justify-center">
                  <XCircle className="h-6 w-6 text-destructive" />
                </div>
                <CardTitle>Invite Not Found</CardTitle>
              </div>
              <CardDescription>{error}</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button variant="outline" onClick={() => router.push('/servers')} className="w-full">
                Back to Servers
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* Success State */}
        {success && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                  <CheckCircle2 className="h-6 w-6 text-green-500" />
                </div>
                <CardTitle>Successfully Joined!</CardTitle>
              </div>
              <CardDescription>
                {inviteType === 'server'
                  ? `You've joined ${invite?.server?.name}. Redirecting...`
                  : `You've joined the channel ${channelInfo?.channel.name}. Redirecting...`}
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        {/* Invite Details - Server Invite */}
        {!loading && !success && inviteType === 'server' && invite && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <ServerIcon className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <CardTitle>{invite.server?.name}</CardTitle>
                  <CardDescription>
                    Invited by {invite.createdBy?.name || 'Unknown'}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Invite Details */}
              <div className="space-y-2">
                {invite.expiresAt && (
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className={isExpired ? 'text-destructive' : 'text-muted-foreground'}>
                      {isExpired
                        ? 'Expired'
                        : `Expires ${new Date(invite.expiresAt).toLocaleDateString()}`}
                    </span>
                  </div>
                )}

                {invite.maxUses && (
                  <div className="flex items-center gap-2 text-sm">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span
                      className={isMaxUsesReached ? 'text-destructive' : 'text-muted-foreground'}
                    >
                      {invite.usesCount} / {invite.maxUses} uses
                    </span>
                  </div>
                )}
              </div>

              {/* Warning Messages */}
              {!canJoin && (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-3">
                  <p className="text-sm text-destructive font-medium">
                    {isExpired && 'This invite has expired.'}
                    {isMaxUsesReached && 'This invite has reached its maximum uses.'}
                  </p>
                </div>
              )}

              {error && (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-3">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}
            </CardContent>

            <CardFooter className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => router.push('/servers')}
                disabled={joining}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button onClick={handleJoin} disabled={!canJoin || joining} className="flex-1">
                {joining && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Join Server
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* Invite Details - Channel Invite */}
        {!loading && !success && inviteType === 'channel' && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Lock className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <CardTitle>Join Private Channel</CardTitle>
                  <CardDescription>
                    You&apos;ve been invited to join a private channel
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Hash className="h-4 w-4" />
                <span>Channel invite code: {code}</span>
              </div>

              {error && (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-3">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              <div className="bg-muted/50 border rounded-lg p-3">
                <p className="text-sm text-muted-foreground">
                  <strong>Note:</strong> You must be a member of the server to join this private
                  channel.
                </p>
              </div>
            </CardContent>

            <CardFooter className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => router.push('/servers')}
                disabled={joining}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button onClick={handleJoin} disabled={joining} className="flex-1">
                {joining && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Join Channel
              </Button>
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
}
