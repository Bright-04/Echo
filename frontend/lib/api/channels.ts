import { authFetch } from '../apiClient';
import type { Channel } from '../types';

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

/**
 * Create a new channel in a server
 * Requires authentication and OWNER/ADMIN role
 */
export async function createChannel(
  serverId: string,
  name: string,
  type?: string,
): Promise<Channel> {
  const response = await authFetch(`${BASE_URL}/channels`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ serverId, name, type }),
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
