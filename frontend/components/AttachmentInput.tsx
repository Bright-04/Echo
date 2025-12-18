'use client';

import React, { useState } from 'react';
import { X, FileText, Image as ImageIcon, File } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface AttachmentPreview {
  file: File;
  previewUrl?: string;
}

interface AttachmentInputProps {
  attachments: AttachmentPreview[];
  onAttachmentsChange: (attachments: AttachmentPreview[]) => void;
  disabled?: boolean;
}

export function AttachmentInput({
  attachments,
  onAttachmentsChange,
  disabled,
}: AttachmentInputProps) {
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setError(null);

    // Validate files
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'text/plain',
    ];

    const validFiles: AttachmentPreview[] = [];

    for (const file of files) {
      if (file.size > maxSize) {
        setError(`${file.name} is too large. Max size is 10MB.`);
        continue;
      }

      if (!allowedTypes.includes(file.type)) {
        setError(`${file.name} has an unsupported file type.`);
        continue;
      }

      const preview: AttachmentPreview = { file };

      // Create preview URL for images
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          preview.previewUrl = reader.result as string;
          onAttachmentsChange([...attachments, preview]);
        };
        reader.readAsDataURL(file);
      } else {
        validFiles.push(preview);
      }
    }

    if (validFiles.length > 0) {
      onAttachmentsChange([...attachments, ...validFiles]);
    }

    // Reset input
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    onAttachmentsChange(attachments.filter((_, i) => i !== index));
  };

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) {
      return <ImageIcon className="h-4 w-4" />;
    }
    if (file.type === 'application/pdf') {
      return <FileText className="h-4 w-4" />;
    }
    return <File className="h-4 w-4" />;
  };

  return (
    <div className="space-y-2">
      {/* File input (hidden) */}
      <input
        type="file"
        id="attachment-input"
        multiple
        accept="image/*,.pdf,.txt"
        onChange={handleFileSelect}
        disabled={disabled}
        className="hidden"
      />

      {/* Error message */}
      {error && (
        <div className="text-xs text-destructive bg-destructive/10 p-2 rounded-md">{error}</div>
      )}

      {/* Attachment previews */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((attachment, index) => (
            <div key={index} className="relative group bg-muted rounded-lg overflow-hidden border">
              {attachment.previewUrl ? (
                // Image preview
                <div className="w-20 h-20 relative">
                  <img
                    src={attachment.previewUrl}
                    alt={attachment.file.name}
                    className="w-full h-full object-cover"
                  />
                  <Button
                    size="sm"
                    variant="destructive"
                    className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => removeAttachment(index)}
                    disabled={disabled}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                // File preview
                <div className="w-40 p-2 flex items-center gap-2">
                  <div className="flex-shrink-0 text-muted-foreground">
                    {getFileIcon(attachment.file)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs truncate">{attachment.file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(attachment.file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0"
                    onClick={() => removeAttachment(index)}
                    disabled={disabled}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
