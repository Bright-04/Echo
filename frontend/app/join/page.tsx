'use client';

import React, { useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Link2 } from 'lucide-react';

export default function JoinPage() {
  const router = useRouter();
  const [inviteCode, setInviteCode] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inviteCode.trim()) {
      router.push(`/join/${inviteCode.trim()}`);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <form onSubmit={handleSubmit}>
          <CardHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Link2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle>Join a Server</CardTitle>
                <CardDescription>Enter an invite code to join an existing server</CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="inviteCode">Invite Code</Label>
              <Input
                id="inviteCode"
                value={inviteCode}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInviteCode(e.target.value)}
                placeholder="e.g., AbCd1234"
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                Invite codes are 8 characters long and case-sensitive
              </p>
            </div>
          </CardContent>

          <CardFooter className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push('/servers')}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!inviteCode.trim()} className="flex-1">
              Continue
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
