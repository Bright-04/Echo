import { authFetch } from '../apiClient';
import type { Server, ServerInvite, ServerMember, ApiError } from '../types';

// Use environment variable or fallback to localhost for development
// During Railway build, this will be a placeholder - actual URL set at runtime
const API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

/**
 * Create a new server
 */
export async function createServer(name: string): Promise<Server> {
  const response = await authFetch(`${API_BASE}/servers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Failed to create server',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }

  return response.json();
}

/**
 * Get all servers (user is a member of)
 */
export async function getServers(): Promise<Server[]> {
  const response = await authFetch(`${API_BASE}/servers`);

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message:
        response.status === 401
          ? 'Authentication required. Please sign in again.'
          : `Failed to fetch servers (${response.status} ${response.statusText})`,
      statusCode: response.status,
    }));
    // eslint-disable-next-line no-console
    console.error('getServers failed:', { status: response.status, message: error.message });
    throw new Error(error.message);
  }

  return response.json();
}

/**
 * Get server by ID
 */
export async function getServerById(id: string): Promise<Server> {
  const response = await authFetch(`${API_BASE}/servers/${id}`);

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Server not found',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }

  return response.json();
}

/**
 * Delete server (requires OWNER role)
 */
export async function deleteServer(id: string): Promise<void> {
  const response = await authFetch(`${API_BASE}/servers/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Failed to delete server',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }
}

/**
 * Create an invite for a server (requires OWNER or ADMIN role)
 */
export async function createInvite(
  serverId: string,
  options?: { expiresAt?: string; maxUses?: number },
): Promise<ServerInvite> {
  const response = await authFetch(`${API_BASE}/invites/servers/${serverId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options || {}),
  });

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Failed to create invite',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }

  return response.json();
}

/**
 * Get invite details by code (public)
 */
export async function getInvite(code: string): Promise<ServerInvite> {
  const response = await authFetch(`${API_BASE}/invites/${code}`);

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Invite not found or expired',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }

  return response.json();
}

/**
 * Join a server via invite code
 */
export async function joinServerViaInvite(code: string): Promise<ServerMember> {
  const response = await authFetch(`${API_BASE}/invites/${code}/join`, {
    method: 'POST',
  });

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Failed to join server',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }

  return response.json();
}

/**
 * Delete/revoke an invite (requires OWNER or ADMIN role)
 */
export async function deleteInvite(code: string): Promise<void> {
  const response = await authFetch(`${API_BASE}/invites/${code}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Failed to delete invite',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }
}

/**
 * List all invites for a server (requires OWNER or ADMIN role)
 */
export async function getServerInvites(serverId: string): Promise<ServerInvite[]> {
  const response = await authFetch(`${API_BASE}/invites/servers/${serverId}/list`);

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Failed to fetch invites',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }

  return response.json();
}

/**
 * Get server members with user details
 */
export async function getServerMembers(serverId: string): Promise<ServerMember[]> {
  const response = await authFetch(`${API_BASE}/servers/${serverId}/members`);

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      message: 'Failed to fetch server members',
      statusCode: response.status,
    }));
    throw new Error(error.message);
  }

  return response.json();
}
