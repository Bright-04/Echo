import { authFetch } from '../apiClient';
import type { Channel } from '../types';

// Use environment variable or fallback to localhost for development
const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

/**
 * Create a new channel in a server
 * Requires authentication and OWNER/ADMIN role
 */
export async function createChannel(
  serverId: string,
  name: string,
  type?: string,
  isPublic?: boolean,
  description?: string,
  voiceEnabled?: boolean,
  videoEnabled?: boolean,
): Promise<Channel> {
  const response = await authFetch(`${BASE_URL}/channels`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      serverId,
      name,
      type,
      isPublic,
      description,
      voiceEnabled,
      videoEnabled,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to create channel' }));
    const errorMessage = error.message || 'Failed to create channel';

    // Add more context for 403 errors
    if (response.status === 403) {
      console.error('Channel creation forbidden:', errorMessage);

      if (errorMessage.includes('not a member')) {
        throw new Error(
          'You are not a member of this server. Please join the server first or create your own.',
        );
      }

      throw new Error(
        `Permission denied: ${errorMessage}. You need to be an owner or admin of this server.`,
      );
    }

    throw new Error(errorMessage);
  }
  return response.json();
}

/**
 * Get all channels for a specific server
 */
export async function getChannelsByServer(serverId: string): Promise<Channel[]> {
  const response = await authFetch(`${BASE_URL}/channels?serverId=${serverId}`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to fetch channels' }));
    throw new Error(error.message || 'Failed to fetch channels');
  }

  return response.json();
}

/**
 * Get a single channel by ID
 */
export async function getChannelById(channelId: string): Promise<Channel> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Channel not found' }));
    throw new Error(error.message || 'Channel not found');
  }

  return response.json();
}

/**
 * Delete a channel
 * Requires authentication and OWNER/ADMIN role
 */
export async function deleteChannel(channelId: string): Promise<void> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to delete channel' }));
    throw new Error(error.message || 'Failed to delete channel');
  }
}

/**
 * Update a channel
 * Requires authentication and OWNER/ADMIN role
 */
export async function updateChannel(
  channelId: string,
  data: {
    name?: string;
    description?: string;
    isPublic?: boolean;
    voiceEnabled?: boolean;
    videoEnabled?: boolean;
  },
): Promise<Channel> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to update channel' }));
    throw new Error(error.message || 'Failed to update channel');
  }

  return response.json();
}

// ==================== Channel Invites ====================

export interface ChannelInvite {
  id: string;
  code: string;
  channelId: string;
  createdBy: string;
  expiresAt?: string;
  maxUses?: number;
  uses: number;
  createdAt: string;
  creator?: {
    id: string;
    username?: string;
    name?: string;
  };
}

/**
 * Create a channel invite
 * Requires OWNER/ADMIN role
 */
export async function createChannelInvite(
  channelId: string,
  maxUses?: number,
  expiresAt?: string,
): Promise<ChannelInvite> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}/invites`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ maxUses, expiresAt }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to create invite' }));
    throw new Error(error.message || 'Failed to create invite');
  }

  return response.json();
}

/**
 * List channel invites
 * Requires OWNER/ADMIN role
 */
export async function listChannelInvites(channelId: string): Promise<ChannelInvite[]> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}/invites`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to list invites' }));
    throw new Error(error.message || 'Failed to list invites');
  }

  return response.json();
}

/**
 * Revoke a channel invite
 * Requires OWNER/ADMIN role
 */
export async function revokeChannelInvite(channelId: string, code: string): Promise<void> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}/invites/${code}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to revoke invite' }));
    throw new Error(error.message || 'Failed to revoke invite');
  }
}

/**
 * Join a channel via invite code
 */
export async function joinChannelViaInvite(
  code: string,
): Promise<{ message: string; channel: Channel }> {
  const response = await authFetch(`${BASE_URL}/channels/join/${code}`, {
    method: 'POST',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to join channel' }));
    throw new Error(error.message || 'Failed to join channel');
  }

  return response.json();
}

// ==================== Channel Members ====================

export interface ChannelMember {
  id: string;
  userId: string;
  channelId: string;
  joinedAt: string;
  user?: {
    id: string;
    name?: string;
    username?: string;
    email: string;
    avatarUrl?: string;
  };
}

/**
 * Add a member to a private channel
 * Requires OWNER/ADMIN role
 */
export async function addChannelMember(channelId: string, userId: string): Promise<ChannelMember> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}/members`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to add member' }));
    throw new Error(error.message || 'Failed to add member');
  }

  return response.json();
}

/**
 * List channel members
 */
export async function listChannelMembers(channelId: string): Promise<ChannelMember[]> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}/members`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to list members' }));
    throw new Error(error.message || 'Failed to list members');
  }

  return response.json();
}

/**
 * Remove a member from a private channel
 * Requires OWNER/ADMIN role
 */
export async function removeChannelMember(channelId: string, userId: string): Promise<void> {
  const response = await authFetch(`${BASE_URL}/channels/${channelId}/members/${userId}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to remove member' }));
    throw new Error(error.message || 'Failed to remove member');
  }
}
