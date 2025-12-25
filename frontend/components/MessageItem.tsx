'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MoreVertical, Pencil, Trash2, Check, X } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { AttachmentDisplay, type Attachment } from '@/components/AttachmentDisplay';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { authFetch } from '@/lib/apiClient';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type Message = {
  id: string;
  channelId: string;
  authorId?: string;
  author?: {
    id: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    avatarUrl?: string | null;
  };
  content: string;
  isDeleted?: boolean;
  editedAt?: string | null;
  createdAt: string;
  attachments?: Attachment[];
};

interface MessageItemProps {
  message: Message;
  currentUserId?: string;
  isAdmin?: boolean;
  onEdit: (messageId: string, newContent: string) => void;
  onDelete: (messageId: string) => void;
}

export function MessageItem({
  message,
  currentUserId,
  isAdmin = false,
  onEdit,
  onDelete,
}: MessageItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [showMenu, setShowMenu] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<string | null>(null);
  const [formattedDate, setFormattedDate] = useState<string>('');
  const menuRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messageRef = useRef<HTMLLIElement>(null);
  const editButtonsRef = useRef<HTMLDivElement>(null);

  const isOwnMessage = currentUserId && message.authorId === currentUserId;
  const canEdit = isOwnMessage && !message.isDeleted && isWithinEditWindow(message.createdAt);
  const canDelete = (isOwnMessage || isAdmin) && !message.isDeleted;

  // Prevent hydration mismatch by only rendering time-dependent content on client
  useEffect(() => {
    setMounted(true);
    setFormattedDate(new Date(message.createdAt).toLocaleString());
  }, [message.createdAt]);

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    }

    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showMenu]);

  // Auto-resize textarea and scroll to show edit controls
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;

      // Scroll down to show the edit buttons as they appear
      // Use setTimeout to ensure DOM has updated before scrolling
      setTimeout(() => {
        if (editButtonsRef.current) {
          editButtonsRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 100);
    }
  }, [isEditing]);

  function isWithinEditWindow(createdAt: string): boolean {
    const created = new Date(createdAt);
    const now = new Date();
    const diffMs = now.getTime() - created.getTime();
    const fifteenMinutesMs = 15 * 60 * 1000;
    return diffMs < fifteenMinutesMs;
  }

  const calculateTimeRemaining = useCallback((): string | null => {
    const created = new Date(message.createdAt);
    const now = new Date();
    const diffMs = 15 * 60 * 1000 - (now.getTime() - created.getTime());
    if (diffMs <= 0) return null;
    const minutes = Math.floor(diffMs / 60000);
    const seconds = Math.floor((diffMs % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, [message.createdAt]);

  // Update countdown timer
  useEffect(() => {
    if (!canEdit || !mounted) return;

    const updateTimer = () => {
      const remaining = calculateTimeRemaining();
      setTimeRemaining(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [canEdit, mounted, calculateTimeRemaining]);

  useEffect(() => {
    if (!canEdit || !mounted) return;

    const updateTimer = () => {
      const remaining = calculateTimeRemaining();
      setTimeRemaining(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [canEdit, mounted, calculateTimeRemaining]);

  function getDisplayName(): string {
    if (!message.author) return 'Unknown User';
    return message.author.name || message.author.username || message.author.email || 'Unknown User';
  }

  const handleEditClick = () => {
    setIsEditing(true);
    setShowMenu(false);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditContent(message.content);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim() || editContent === message.content) {
      handleCancelEdit();
      return;
    }

    setLoading(true);
    try {
      const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
      const response = await authFetch(`${backend}/messages/${message.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editContent.trim() }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({
          message: 'Failed to edit message',
        }));
        throw new Error(errorData.message || 'Failed to edit message');
      }

      onEdit(message.id, editContent.trim());
      setIsEditing(false);
      toast.success('Message edited successfully');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to edit message');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setLoading(true);
    try {
      const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
      const response = await authFetch(`${backend}/messages/${message.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({
          message: 'Failed to delete message',
        }));
        throw new Error(errorData.message || 'Failed to delete message');
      }

      onDelete(message.id);
      toast.success('Message deleted');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete message');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <li
        ref={messageRef}
        className={cn(
          'group p-3 rounded-lg transition-colors relative',
          message.isDeleted ? 'bg-muted/30 opacity-60' : 'bg-muted/50 hover:bg-muted',
        )}
      >
        <div className="flex gap-3">
          {/* Avatar */}
          <Avatar className="mt-1">
            <AvatarImage src={message.author?.avatarUrl || undefined} alt={getDisplayName()} />
            <AvatarFallback />
          </Avatar>

          {/* Message Content */}
          <div className="flex-1 min-w-0">
            {/* Header */}
            <div className="flex items-baseline gap-2 mb-1 flex-wrap">
              <span className="text-sm font-semibold text-foreground">{getDisplayName()}</span>
              <span className="text-xs text-muted-foreground">{formattedDate || '...'}</span>
              {message.editedAt && !message.isDeleted && (
                <span className="text-xs text-muted-foreground italic">(edited)</span>
              )}
              {canEdit && !isEditing && timeRemaining && (
                <span className="text-xs text-muted-foreground">• {timeRemaining} to edit</span>
              )}
            </div>

            {/* Content */}
            {isEditing ? (
              <div className="space-y-2">
                <textarea
                  ref={textareaRef}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 text-sm border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  rows={1}
                />
                <div ref={editButtonsRef} className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleSaveEdit}
                    disabled={loading || !editContent.trim()}
                  >
                    <Check className="h-4 w-4 mr-1" />
                    Save
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleCancelEdit} disabled={loading}>
                    <X className="h-4 w-4 mr-1" />
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <p
                className={cn(
                  'text-sm text-foreground',
                  message.isDeleted && 'italic text-muted-foreground',
                )}
              >
                {message.content}
              </p>
            )}

            {/* Attachments */}
            {message.attachments && message.attachments.length > 0 && !message.isDeleted && (
              <div className="mt-2">
                <AttachmentDisplay attachments={message.attachments} />
              </div>
            )}
          </div>

          {/* Actions Menu */}
          {!isEditing && (
            <div className="relative" ref={menuRef}>
              <Button
                variant="ghost"
                size="sm"
                className="opacity-50 group-hover:opacity-100 transition-opacity"
                onClick={() => setShowMenu(!showMenu)}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>

              {showMenu && (
                <div className="absolute right-0 bottom-full mb-1 z-10 min-w-[160px] overflow-hidden rounded-md border bg-popover p-1 shadow-md">
                  {canEdit && (
                    <button
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
                      onClick={handleEditClick}
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </button>
                  )}
                  {canDelete && (
                    <button
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground text-destructive"
                      onClick={() => {
                        setShowMenu(false);
                        setShowDeleteDialog(true);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </li>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Message"
        description="Are you sure you want to delete this message? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="destructive"
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}
