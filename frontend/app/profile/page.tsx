'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { User as UserIcon, Mail, Edit2, Save, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorAlert } from '@/components/ui/error-alert';
import { getCurrentUser, createOrUpdateUser } from '@/lib/api/users';
import type { User } from '@/lib/types';
import { toast } from 'sonner';

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/api/auth/signin');
      return;
    }

    if (status === 'authenticated' && session?.user?.email) {
      loadUserProfile();
    }
  }, [status, session, router]);

  const loadUserProfile = async () => {
    if (!session?.user?.email) return;

    try {
      setLoading(true);
      setError(null);
      const userData = await getCurrentUser(session.user.email);
      setUser(userData);
      setEditedName(userData.name || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
      // If user doesn't exist yet, create placeholder
      if (err instanceof Error && err.message.includes('not found')) {
        setUser({
          id: 'temp',
          email: session.user.email,
          name: session.user.name || undefined,
          createdAt: new Date().toISOString(),
        });
        setEditedName(session.user.name || '');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!session?.user?.email) return;

    try {
      setSaving(true);
      await createOrUpdateUser({
        email: session.user.email,
        name: editedName.trim() || undefined,
      });
      setUser((prev) => (prev ? { ...prev, name: editedName.trim() || undefined } : null));
      setIsEditing(false);
      toast.success('Profile updated successfully');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditedName(user?.name || '');
    setIsEditing(false);
  };

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      const parts = name.split(' ');
      if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      }
      return name.substring(0, 2).toUpperCase();
    }
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    return 'U';
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner text="Loading profile..." />
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <ErrorAlert title="Failed to load profile" message={error} onRetry={loadUserProfile} />
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Profile</h1>

        {/* Avatar and Basic Info Card */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>Manage your profile details and preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Avatar */}
            <div className="flex items-center gap-6">
              <div className="relative">
                <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt="Avatar"
                      className="w-24 h-24 rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-3xl font-semibold text-primary">
                      {getInitials(user.name, user.email)}
                    </span>
                  )}
                </div>
                <div className="absolute bottom-0 right-0 w-8 h-8 bg-muted rounded-full flex items-center justify-center border-2 border-background">
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Avatar</p>
                <p className="text-sm text-muted-foreground">Avatar upload coming soon</p>
              </div>
            </div>

            {/* Email (read-only) */}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <Input id="email" type="email" value={user.email} disabled className="flex-1" />
              </div>
              <p className="text-xs text-muted-foreground">Your email address cannot be changed</p>
            </div>

            {/* Display Name (editable) */}
            <div className="space-y-2">
              <Label htmlFor="name">Display Name</Label>
              <div className="flex items-center gap-2">
                {isEditing ? (
                  <>
                    <Input
                      id="name"
                      type="text"
                      value={editedName}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setEditedName(e.target.value)
                      }
                      placeholder="Enter your display name"
                      className="flex-1"
                      disabled={saving}
                    />
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={saving || editedName === user.name}
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleCancel} disabled={saving}>
                      <X className="h-4 w-4" />
                    </Button>
                  </>
                ) : (
                  <>
                    <Input
                      id="name"
                      type="text"
                      value={user.name || 'Not set'}
                      disabled
                      className="flex-1"
                    />
                    <Button size="sm" variant="outline" onClick={() => setIsEditing(true)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground">This is how other users will see you</p>
            </div>

            {/* Member Since */}
            <div className="space-y-2">
              <Label>Member Since</Label>
              <p className="text-sm text-muted-foreground">
                {new Date(user.createdAt).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Account Actions Card */}
        <Card>
          <CardHeader>
            <CardTitle>Account Actions</CardTitle>
            <CardDescription>Manage your account settings</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Button
                variant="outline"
                onClick={() => router.push('/api/auth/signout')}
                className="w-full"
              >
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
