'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { getInvite, joinServerViaInvite } from '@/lib/api/servers';
import type { ServerInvite } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Loader2, ServerIcon, CheckCircle2, XCircle, Clock, Users } from 'lucide-react';

export default function JoinServerPage() {
  const params = useParams();
  const router = useRouter();
  const code = params?.code as string;

  const [invite, setInvite] = useState<ServerInvite | null>(null);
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
        const data = await getInvite(code);
        setInvite(data);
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
      await joinServerViaInvite(code);
      setSuccess(true);

      // Redirect after a short delay
      setTimeout(() => {
        router.push('/servers');
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join server');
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
                You&apos;ve joined {invite?.server?.name}. Redirecting...
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        {/* Invite Details */}
        {!loading && !success && invite && (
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
      </div>
    </div>
  );
}
