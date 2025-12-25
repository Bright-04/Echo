'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Settings, Users, Trash2, Save, ArrowLeft, Crown, Star, Upload, Image } from 'lucide-react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { authFetch } from '@/lib/apiClient';
import { toast } from 'sonner';
import { ErrorAlert } from '@/components/ui/error-alert';
import { MessageSkeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

type Server = {
  id: string;
  name: string;
  description?: string;
  iconUrl?: string;
  ownerId: string;
};

type Member = {
  id: string;
  userId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  joinedAt: string;
  user: {
    id: string;
    name: string | null;
    username: string | null;
    email: string | null;
    avatarUrl: string | null;
  };
};

export default function ServerSettingsPage() {
  const router = useRouter();
  const params = useParams();
  const serverId = params?.serverId as string;
  const { data: session } = useSession();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [server, setServer] = useState<Server | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [serverName, setServerName] = useState('');
  const [serverDescription, setServerDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [kickMember, setKickMember] = useState<Member | null>(null);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
  const currentUserId = session?.user?.id;

  const loadData = useCallback(async () => {
    if (!serverId) return;

    setLoading(true);
    setError(null);

    try {
      // Load server details
      const serverRes = await authFetch(`${backend}/servers/${serverId}`);
      if (!serverRes.ok) {
        throw new Error('Failed to load server');
      }
      const serverData = await serverRes.json();
      setServer(serverData);
      setServerName(serverData.name);
      setServerDescription(serverData.description || '');
      setPreviewUrl(serverData.iconUrl || null);

      // Load members
      const membersRes = await authFetch(`${backend}/servers/${serverId}/members`);
      if (!membersRes.ok) {
        throw new Error('Failed to load members');
      }
      const membersData = await membersRes.json();
      setMembers(membersData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load server');
    } finally {
      setLoading(false);
    }
  }, [serverId, backend]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Cleanup preview URL on unmount or when it changes
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleSaveServerName = async () => {
    if (!serverName.trim()) {
      toast.error('Server name cannot be empty');
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch(`${backend}/servers/${serverId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: serverName,
          description: serverDescription || null,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to update server');
      }

      toast.success('Server updated');
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update server');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteServer = async () => {
    try {
      const res = await authFetch(`${backend}/servers/${serverId}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        throw new Error('Failed to delete server');
      }

      toast.success('Server deleted');
      router.push('/servers');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete server');
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    setIconFile(file);

    // Revoke old preview URL if it's a blob
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    const fileUrl = URL.createObjectURL(file);
    setPreviewUrl(fileUrl);
  };

  const handleIconUpload = async () => {
    if (!iconFile) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', iconFile);

      const res = await authFetch(`${backend}/servers/${serverId}/icon`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error('Failed to upload icon');
      }

      await res.json();
      toast.success('Server icon updated');
      setIconFile(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload icon');
    } finally {
      setUploading(false);
    }
  };

  const handleKickMember = async (member: Member) => {
    try {
      const res = await authFetch(`${backend}/servers/${serverId}/members/${member.userId}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        throw new Error('Failed to kick member');
      }

      toast.success(`${member.user.name || member.user.email} has been removed`);
      setKickMember(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to kick member');
    }
  };

  const handleChangeRole = async (member: Member, newRole: 'ADMIN' | 'MEMBER') => {
    try {
      const res = await authFetch(`${backend}/servers/${serverId}/members/${member.userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });

      if (!res.ok) {
        throw new Error('Failed to change role');
      }

      toast.success(`Role updated to ${newRole}`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change role');
    }
  };

  const isOwner = server?.ownerId === currentUserId;
  const currentMember = members.find((m) => m.userId === currentUserId);
  const isAdmin = currentMember?.role === 'ADMIN' || isOwner;

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'OWNER':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
            <Crown className="h-3 w-3" /> Owner
          </span>
        );
      case 'ADMIN':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
            <Star className="h-3 w-3" /> Admin
          </span>
        );
      default:
        return (
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200">
            Member
          </span>
        );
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

  if (!isAdmin) {
    return (
      <div className="container max-w-4xl mx-auto p-6">
        <ErrorAlert message="You don't have permission to access server settings" />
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
              Server Settings
            </h1>
            <p className="text-muted-foreground">{server?.name}</p>
          </div>
        </div>
      </div>

      {/* Server Icon */}
      <Card>
        <CardHeader>
          <CardTitle>Server Icon</CardTitle>
          <CardDescription>Upload a custom icon for your server</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-6">
            <Avatar className="h-24 w-24">
              <AvatarImage src={previewUrl || undefined} />
              <AvatarFallback>
                <Image className="h-12 w-12" />
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={!isOwner && !isAdmin}
              >
                <Upload className="h-4 w-4 mr-2" />
                Choose Image
              </Button>
              {iconFile && (
                <div className="flex gap-2">
                  <Button onClick={handleIconUpload} disabled={uploading} size="sm">
                    {uploading ? 'Uploading...' : 'Upload Icon'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (previewUrl && previewUrl.startsWith('blob:')) {
                        URL.revokeObjectURL(previewUrl);
                      }
                      setIconFile(null);
                      setPreviewUrl(server?.iconUrl || null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Recommended: Square image, at least 512x512px, max 5MB
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Server Details */}
      <Card>
        <CardHeader>
          <CardTitle>Server Details</CardTitle>
          <CardDescription>Customize your server&apos;s information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="serverName">Name</Label>
            <Input
              id="serverName"
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              placeholder="Enter server name"
              disabled={!isOwner && !isAdmin}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="serverDescription">Description (Optional)</Label>
            <textarea
              id="serverDescription"
              value={serverDescription}
              onChange={(e) => setServerDescription(e.target.value)}
              placeholder="What's this server about?"
              disabled={!isOwner && !isAdmin}
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground">
              {serverDescription.length}/500 characters
            </p>
          </div>
          <Button onClick={handleSaveServerName} disabled={saving || (!isOwner && !isAdmin)}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </CardContent>
      </Card>

      {/* Members */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Members ({members.length})
          </CardTitle>
          <CardDescription>Manage server members and their roles</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {members.map((member) => (
              <div
                key={member.userId}
                className="flex items-center justify-between p-3 rounded-lg border"
              >
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={member.user.avatarUrl || undefined} />
                    <AvatarFallback>
                      {member.user.name?.[0] || member.user.email?.[0] || '?'}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium">
                      {member.user.name || member.user.username || member.user.email}
                    </div>
                    <div className="text-sm text-muted-foreground">{member.user.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {getRoleBadge(member.role)}
                  {isOwner && member.role !== 'OWNER' && (
                    <>
                      <Select
                        value={member.role}
                        onValueChange={(value: string) =>
                          handleChangeRole(member, value as 'ADMIN' | 'MEMBER')
                        }
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ADMIN">Admin</SelectItem>
                          <SelectItem value="MEMBER">Member</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button variant="destructive" size="sm" onClick={() => setKickMember(member)}>
                        Kick
                      </Button>
                    </>
                  )}
                  {isAdmin &&
                    !isOwner &&
                    member.role !== 'OWNER' &&
                    member.userId !== currentUserId && (
                      <Button variant="destructive" size="sm" onClick={() => setKickMember(member)}>
                        Kick
                      </Button>
                    )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      {isOwner && (
        <Card className="border-red-200 dark:border-red-900">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400">Danger Zone</CardTitle>
            <CardDescription>Irreversible and destructive actions</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Server
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Delete Server Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{server?.name}</strong> and all its channels,
              messages, and data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteServer} className="bg-red-600 hover:bg-red-700">
              Delete Server
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Kick Member Dialog */}
      <AlertDialog open={!!kickMember} onOpenChange={() => setKickMember(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kick Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to kick{' '}
              <strong>{kickMember?.user.name || kickMember?.user.email}</strong> from the server?
              They can rejoin if they have an invite link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => kickMember && handleKickMember(kickMember)}
              className="bg-red-600 hover:bg-red-700"
            >
              Kick Member
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
