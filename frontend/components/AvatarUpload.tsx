'use client';

import React, { useState, useRef } from 'react';
import { Upload, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { toast } from 'sonner';
import { authFetch } from '@/lib/apiClient';

interface AvatarUploadProps {
  userId: string;
  currentAvatarUrl?: string;
  onUploadSuccess: (newAvatarUrl: string) => void;
}

export function AvatarUpload({ userId, currentAvatarUrl, onUploadSuccess }: AvatarUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error('Image must be less than 5MB');
      return;
    }

    // Show preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Upload immediately
    handleUpload(file);
  };

  const handleUpload = async (file: File) => {
    try {
      setUploading(true);
      const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

      const formData = new FormData();
      formData.append('file', file);

      const response = await authFetch(`${backend}/users/${userId}/avatar`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({
          message: 'Failed to upload avatar',
        }));
        throw new Error(errorData.message || 'Failed to upload avatar');
      }

      const data = await response.json();
      onUploadSuccess(data.avatarUrl);
      toast.success('Avatar uploaded successfully!');
      setPreviewUrl(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to upload avatar');
      setPreviewUrl(null);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } finally {
      setUploading(false);
    }
  };

  const handleCancelPreview = () => {
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex items-center gap-6">
      <div className="relative">
        {/* Avatar Preview */}
        <div className="w-24 h-24 rounded-full overflow-hidden bg-primary/10 flex items-center justify-center border-2 border-border">
          {previewUrl || currentAvatarUrl ? (
            <img
              src={previewUrl || currentAvatarUrl}
              alt="Avatar"
              className="w-full h-full object-cover"
            />
          ) : (
            <Upload className="h-8 w-8 text-muted-foreground" />
          )}
        </div>

        {/* Upload indicator */}
        {uploading && (
          <div className="absolute inset-0 bg-background/80 rounded-full flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
          disabled={uploading}
        />
      </div>

      <div className="flex-1">
        <p className="text-sm font-medium mb-2">Profile Picture</p>
        <p className="text-xs text-muted-foreground mb-3">JPG, PNG or GIF. Max size 5MB.</p>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={triggerFileInput} disabled={uploading}>
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                {currentAvatarUrl ? 'Change Avatar' : 'Upload Avatar'}
              </>
            )}
          </Button>
          {previewUrl && !uploading && (
            <Button size="sm" variant="ghost" onClick={handleCancelPreview}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
