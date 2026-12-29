'use client';

import React, { useEffect, useLayoutEffect, useState, useCallback, useRef } from 'react';
import {
  AlertCircle,
  Hash,
  Send,
  Paperclip,
  Loader2,
  Lock,
  UserPlus,
  Users,
  Settings,
  Phone,
  Video,
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useSocket } from '../../hooks/useSocket';
import { usePresence } from '../../hooks/usePresence';
import { useChannelMessages } from '../../hooks/useChannelMessages';
import { ErrorAlert } from '@/components/ui/error-alert';
import { MessageSkeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { authFetch } from '@/lib/apiClient';
import { AttachmentInput, type AttachmentPreview } from '@/components/AttachmentInput';
import { MessageItem } from '@/components/MessageItem';
import { TypingIndicator } from '@/components/TypingIndicator';
import { ChannelInviteDialog } from '@/components/ChannelInviteDialog';
import { InviteMembersDialog } from '@/components/InviteMembersDialog';
import { MemberList } from '@/components/MemberList';
import { toast } from 'sonner';

type Channel = {
  id: string;
  name: string;
  description?: string;
  serverId: string;
  type?: string;
  isPublic?: boolean;
  voiceEnabled?: boolean;
  videoEnabled?: boolean;
};

type Member = {
  id: string;
  userId: string;
  user?: {
    id: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    avatarUrl?: string | null;
  };
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
};

export default function ClientChannel({ channelId }: { channelId: string }) {
  const { data: session } = useSession();
  const [channel, setChannel] = useState<Channel | null>(null);
  const {
    messages,
    setMessages,
    hasOlder,
    loadingOlder,
    loadLatest: loadLatestMessages,
    loadOlder,
    addMessage,
  } = useChannelMessages(channelId);
  const [serverMembers, setServerMembers] = useState<Member[]>([]);
  const [showMemberList, setShowMemberList] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<AttachmentPreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Array<{ userId: string; username: string }>>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [showMembersDialog, setShowMembersDialog] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  // Distance from the bottom to restore once older messages are inserted above.
  const restoreFromBottomRef = useRef<number | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const router = useRouter();
  const { updatePresence } = usePresence();

  // Debug: Log session structure
  useEffect(() => {
    console.log('Session data:', session);
    console.log('Session user:', session?.user);
  }, [session]);

  const currentUserId = session?.user?.id;
  const isAdmin = false; // TODO: Get from server member role

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleMessageEdited = useCallback(
    (event: { id: string; content: string; editedAt: string }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === event.id ? { ...msg, content: event.content, editedAt: event.editedAt } : msg,
        ),
      );
    },
    [setMessages],
  );

  const handleMessageDeleted = useCallback(
    (event: { id: string }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === event.id
            ? { ...msg, isDeleted: true, content: 'This message was deleted' }
            : msg,
        ),
      );
    },
    [setMessages],
  );

  const handleTypingUpdate = useCallback(
    (event: { channelId: string; userId: string; username: string; isTyping: boolean }) => {
      // Only log when typing STARTS to reduce spam
      if (event.isTyping) {
        console.log(
          '[ClientChannel] User started typing:',
          event.username,
          'in channel',
          event.channelId,
        );
      }

      // Only show typing for this channel and exclude current user
      if (event.channelId !== channelId || event.userId === currentUserId) {
        return;
      }

      setTypingUsers((prev) => {
        if (event.isTyping) {
          // Add user if not already in the list
          if (prev.find((u) => u.userId === event.userId)) {
            return prev;
          }
          return [...prev, { userId: event.userId, username: event.username }];
        } else {
          // Remove user from the list
          return prev.filter((u) => u.userId !== event.userId);
        }
      });
    },
    [channelId, currentUserId],
  );

  const handlePresenceUpdate = useCallback(
    (event: { userId: string; status: 'online' | 'offline' | 'away'; timestamp: string }) => {
      updatePresence(event.userId, event.status, event.timestamp);
    },
    [updatePresence],
  );

  const joinChannelRef = useRef<((channelId: string) => void) | null>(null);

  const handleReconnect = useCallback(() => {
    console.log('[ClientChannel] Socket reconnected, clearing state and rejoining channel');
    // Clear typing users on reconnect (they may have left)
    setTypingUsers([]);
    // Re-join current channel to ensure we receive messages
    if (channelId && joinChannelRef.current) {
      // Use setTimeout to ensure socket is fully ready
      setTimeout(() => {
        console.log('[ClientChannel] Rejoining channel:', channelId);
        if (joinChannelRef.current) joinChannelRef.current(channelId);
      }, 100);
    }
  }, [channelId]);

  const handleChannelRemoved = useCallback(
    (event: { channelId: string }) => {
      if (event.channelId === channelId) setError('You no longer have access to this channel.');
    },
    [channelId],
  );

  const { joinChannel, sendMessage, sendTypingStart, sendTypingStop, isConnected } = useSocket(
    addMessage,
    handleMessageEdited,
    handleMessageDeleted,
    handleTypingUpdate,
    handlePresenceUpdate,
    handleReconnect,
    handleChannelRemoved,
  );

  // Update ref when joinChannel changes
  useEffect(() => {
    joinChannelRef.current = joinChannel;
  }, [joinChannel]);

  const loadChannelData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

      // Load channel info and messages in parallel
      // Settled, not all: a private channel refuses both, and its own error is the useful one
      const [channelResult, messagesResult] = await Promise.allSettled([
        authFetch(`${backend}/channels/${channelId}`),
        loadLatestMessages(),
      ]);
      if (channelResult.status === 'rejected') throw channelResult.reason;
      const channelRes = channelResult.value;

      if (!channelRes.ok) {
        if (channelRes.status === 403) {
          throw new Error(
            'Access Denied: You do not have access to this private channel. Ask an admin for an invite.',
          );
        }
        // Try to parse error, but handle empty responses gracefully
        const text = await channelRes.text();
        const errorData = text ? JSON.parse(text) : { message: 'Channel not found' };
        throw new Error(errorData.message || 'Channel not found');
      }

      if (messagesResult.status === 'rejected') throw messagesResult.reason;

      // Parse successful responses, handling empty responses gracefully
      const channelText = await channelRes.text();
      const channelData = channelText ? JSON.parse(channelText) : null;

      if (!channelData) {
        throw new Error('Channel data is empty');
      }

      setChannel(channelData);

      // Load server members
      if (channelData.serverId) {
        const membersRes = await authFetch(`${backend}/servers/${channelData.serverId}/members`);
        if (membersRes.ok) {
          const membersText = await membersRes.text();
          const membersData = membersText ? JSON.parse(membersText) : [];
          setServerMembers(membersData);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unexpected error occurred');
      // eslint-disable-next-line no-console
      console.error('Failed to load channel data', e);
    } finally {
      setLoading(false);
    }
  }, [channelId, loadLatestMessages]);

  useEffect(() => {
    loadChannelData();
  }, [loadChannelData]);

  useEffect(() => {
    if (joinChannel) joinChannel(channelId);

    // Cleanup on unmount or channel change
    return () => {
      // Clear typing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      // Send typing:stop if switching channels
      if (sendTypingStop) {
        sendTypingStop(channelId);
      }
    };
  }, [joinChannel, channelId, sendTypingStop]);

  // Follow new messages, but stay put when an edit or an older page changes the list.
  const newestMessageId = messages.at(-1)?.id;
  useEffect(() => {
    if (!newestMessageId) return;
    // Use setTimeout to ensure DOM has updated
    const timer = setTimeout(() => scrollToBottom(), 50);
    return () => clearTimeout(timer);
  }, [newestMessageId]);

  useLayoutEffect(() => {
    const area = scrollAreaRef.current;
    if (!area || restoreFromBottomRef.current === null) return;
    area.scrollTop = area.scrollHeight - restoreFromBottomRef.current;
    restoreFromBottomRef.current = null;
  }, [messages]);

  const handleLoadOlder = async () => {
    const area = scrollAreaRef.current;
    try {
      await loadOlder(() => {
        if (area) restoreFromBottomRef.current = area.scrollHeight - area.scrollTop;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load older messages');
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!content.trim() && attachments.length === 0) return;
    if (!isConnected) {
      setSendError('Not connected to chat server. Please sign in.');
      return;
    }
    try {
      setSendError(null);
      setUploading(true);

      // Stop typing indicator
      if (sendTypingStop) sendTypingStop(channelId);
      setIsTyping(false);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

      // If we have attachments, create message via REST API to get the message ID
      if (attachments.length > 0) {
        // Create message via REST API
        const messageContent = content.trim() || '📎'; // Use paperclip if no text
        const msgResponse = await authFetch(`${backend}/channels/${channelId}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: messageContent }),
        });

        if (!msgResponse.ok) throw new Error('Failed to create message');
        const msgData = await msgResponse.json();
        const messageId = msgData.id;

        // Upload each attachment
        for (const attachment of attachments) {
          const formData = new FormData();
          formData.append('file', attachment.file);

          const uploadResponse = await authFetch(`${backend}/messages/${messageId}/attachments`, {
            method: 'POST',
            body: formData,
          });

          if (!uploadResponse.ok) {
            const errorData = await uploadResponse.json().catch(() => ({
              message: 'Failed to upload attachment',
            }));
            throw new Error(errorData.message);
          }
        }

        toast.success(`Uploaded ${attachments.length} attachment(s)`);

        // The socket does not announce messages sent over REST, so fetch them
        await loadLatestMessages();
      } else if (content.trim()) {
        // No attachments, send via WebSocket
        sendMessage(channelId, content.trim());
      }

      setContent('');
      setAttachments([]);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send message');
      toast.error(err instanceof Error ? err.message : 'Failed to send message');
      // eslint-disable-next-line no-console
      console.error('Failed to send message', err);
    } finally {
      setUploading(false);
    }
  };

  const handleEditMessage = (messageId: string, newContent: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? { ...msg, content: newContent, editedAt: new Date().toISOString() }
          : msg,
      ),
    );
  };

  const handleDeleteMessage = (messageId: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? { ...msg, isDeleted: true, content: 'This message was deleted' }
          : msg,
      ),
    );
  };

  return (
    <main className="flex flex-col h-screen max-h-screen">
      {/* Header */}
      <div className="border-b p-4 bg-background">
        <div className="flex items-center justify-between mb-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {channel?.isPublic === false ? (
                <Lock className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              ) : (
                <Hash className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-semibold truncate">
                  {loading ? 'Loading...' : channel?.name || `Channel ${channelId}`}
                </h2>
                {channel?.description && (
                  <p className="text-sm text-muted-foreground truncate mt-0.5">
                    {channel.description}
                  </p>
                )}
              </div>
              {channel?.isPublic === false && (
                <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-medium flex-shrink-0">
                  <Lock className="h-3 w-3" />
                  Private
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Join Voice/Video Button */}
            {(channel?.voiceEnabled || channel?.videoEnabled) && (
              <Button
                size="sm"
                variant="default"
                onClick={() => router.push(`/channels/${channelId}/voice`)}
                title={channel?.videoEnabled ? 'Join Video Call' : 'Join Voice Call'}
                className="gap-1"
              >
                {channel?.videoEnabled ? (
                  <>
                    <Video className="h-4 w-4" />
                    <span className="hidden sm:inline">Join Video</span>
                  </>
                ) : (
                  <>
                    <Phone className="h-4 w-4" />
                    <span className="hidden sm:inline">Join Voice</span>
                  </>
                )}
              </Button>
            )}

            {/* Invite Buttons (only for private channels) */}
            {channel?.isPublic === false && !loading && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowMembersDialog(true)}
                  title="Add members to this channel"
                >
                  <UserPlus className="h-4 w-4 mr-1" />
                  Add Members
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowInviteDialog(true)}
                  title="Generate invite link"
                >
                  <Users className="h-4 w-4 mr-1" />
                  Invite Link
                </Button>
              </>
            )}

            {/* Settings Button (admin/owner only) */}
            {isAdmin && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => router.push(`/channels/${channelId}/settings`)}
                title="Channel settings"
              >
                <Settings className="h-4 w-4" />
              </Button>
            )}

            {/* Toggle Member List */}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowMemberList(!showMemberList)}
              title={showMemberList ? 'Hide members' : 'Show members'}
              className="lg:hidden"
            >
              <Users className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-muted-foreground">
            {isConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
        {!isConnected && (
          <div className="mt-2 flex items-start gap-2 p-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md">
            <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 dark:text-amber-200">
              Real-time chat unavailable.{' '}
              <a
                href="/api/auth/signin"
                className="underline font-medium hover:text-amber-900 dark:hover:text-amber-100"
              >
                Sign in
              </a>{' '}
              to enable live messaging.
            </p>
          </div>
        )}
      </div>

      {/* Main Content: Messages + Member List */}
      <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-0">
        {/* Messages */}
        <div className="flex flex-col overflow-hidden">
          <div ref={scrollAreaRef} className="flex-1 overflow-y-auto p-4">
            {loading && (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <MessageSkeleton key={i} />
                ))}
              </div>
            )}

            {error && !loading && (
              <ErrorAlert
                title="Failed to load channel"
                message={error}
                onRetry={loadChannelData}
              />
            )}

            {!loading && !error && messages.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <Hash className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No messages yet. Start the conversation!</p>
              </div>
            )}

            {!loading && !error && hasOlder && (
              <div className="mb-3 text-center">
                <Button size="sm" variant="ghost" onClick={handleLoadOlder} disabled={loadingOlder}>
                  {loadingOlder && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Load older messages
                </Button>
              </div>
            )}

            {!loading && !error && messages.length > 0 && (
              <ul className="space-y-3">
                {messages.map((m) => (
                  <MessageItem
                    key={m.id}
                    message={m}
                    currentUserId={currentUserId}
                    isAdmin={isAdmin}
                    onEdit={handleEditMessage}
                    onDelete={handleDeleteMessage}
                  />
                ))}
                <div ref={messagesEndRef} />
              </ul>
            )}

            {/* Typing Indicator */}
            {typingUsers.length > 0 && <TypingIndicator typingUsers={typingUsers} />}
          </div>

          {/* Input */}
          <div className="border-t p-4 bg-background">
            {sendError && (
              <div className="mb-2 p-2 bg-destructive/10 border border-destructive/20 rounded-md">
                <p className="text-xs text-destructive">{sendError}</p>
              </div>
            )}

            {/* Attachment Preview */}
            <AttachmentInput
              attachments={attachments}
              onAttachmentsChange={setAttachments}
              disabled={!isConnected || uploading}
            />

            <form onSubmit={handleSend} className="flex gap-2 mt-2">
              <label htmlFor="attachment-input">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!isConnected || uploading}
                  onClick={() => document.getElementById('attachment-input')?.click()}
                >
                  <Paperclip className="h-4 w-4" />
                </Button>
              </label>
              <input
                className="flex-1 px-3 py-2 border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                value={content}
                onChange={(e) => {
                  const newValue = e.target.value;
                  setContent(newValue);

                  // Handle typing indicators
                  if (newValue.trim()) {
                    // Send typing:start on first keystroke
                    if (!isTyping && sendTypingStart) {
                      sendTypingStart(channelId);
                      setIsTyping(true);
                    }

                    // Clear previous timeout
                    if (typingTimeoutRef.current) {
                      clearTimeout(typingTimeoutRef.current);
                    }

                    // Auto-stop typing after 3 seconds of no activity
                    // The backend also has a 3s timeout, so they'll be in sync
                    typingTimeoutRef.current = setTimeout(() => {
                      if (sendTypingStop) {
                        sendTypingStop(channelId);
                        setIsTyping(false);
                      }
                    }, 3000);
                  } else {
                    // Input cleared - stop typing immediately
                    if (isTyping && sendTypingStop) {
                      sendTypingStop(channelId);
                      setIsTyping(false);
                    }
                    if (typingTimeoutRef.current) {
                      clearTimeout(typingTimeoutRef.current);
                      typingTimeoutRef.current = null;
                    }
                  }
                }}
                placeholder={isConnected ? 'Write a message...' : 'Sign in to send messages'}
                disabled={!isConnected || uploading}
              />
              <Button
                type="submit"
                disabled={
                  !isConnected || uploading || (!content.trim() && attachments.length === 0)
                }
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
          </div>
        </div>

        {/* Member List Panel */}
        <div
          className={`border-l bg-muted/30 overflow-y-auto p-4 ${
            showMemberList ? 'block' : 'hidden'
          } lg:block`}
        >
          <MemberList members={serverMembers} />
        </div>
      </div>

      {/* Dialogs */}
      {channel && (
        <>
          <ChannelInviteDialog
            isOpen={showInviteDialog}
            onClose={() => setShowInviteDialog(false)}
            channelId={channel.id}
            channelName={channel.name}
          />
          <InviteMembersDialog
            isOpen={showMembersDialog}
            onClose={() => setShowMembersDialog(false)}
            channelId={channel.id}
            serverId={channel.serverId}
            channelName={channel.name}
          />
        </>
      )}
    </main>
  );
}
