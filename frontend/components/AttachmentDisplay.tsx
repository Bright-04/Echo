'use client';

import React from 'react';
import { FileText, Download, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface Attachment {
  id: string;
  filename: string;
  url: string;
  mimeType: string;
  size: number;
}

interface AttachmentDisplayProps {
  attachments: Attachment[];
  onDownload?: (attachment: Attachment) => void;
}

export function AttachmentDisplay({ attachments, onDownload }: AttachmentDisplayProps) {
  if (attachments.length === 0) return null;

  const isImage = (mimeType: string) => mimeType.startsWith('image/');

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="mt-2 space-y-2">
      {attachments.map((attachment) => (
        <div key={attachment.id} className="rounded-lg overflow-hidden border bg-muted/30">
          {isImage(attachment.mimeType) ? (
            // Image attachment
            <div className="relative group">
              <img
                src={attachment.url}
                alt={attachment.filename}
                className="max-w-sm max-h-64 object-contain cursor-pointer"
                onClick={() => window.open(attachment.url, '_blank')}
              />
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => window.open(attachment.url, '_blank')}
                >
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : (
            // File attachment
            <div className="p-3 flex items-center gap-3">
              <div className="flex-shrink-0 p-2 bg-background rounded">
                <FileText className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{attachment.filename}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(attachment.size)}</p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  onDownload ? onDownload(attachment) : window.open(attachment.url, '_blank')
                }
              >
                <Download className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
