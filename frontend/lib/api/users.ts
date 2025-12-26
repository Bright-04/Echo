import { authFetch } from '../apiClient';
import type { User } from '../types';

// Use environment variable or fallback to localhost for development
const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

/**
 * Get user by email
 */
export async function getUserByEmail(email: string): Promise<User> {
  const response = await authFetch(`${BASE_URL}/users/${encodeURIComponent(email)}`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'User not found' }));
    throw new Error(error.message || 'User not found');
  }

  return response.json();
}

/**
 * Get current authenticated user
 * This is a convenience function that uses the session email
 */
export async function getCurrentUser(email: string): Promise<User> {
  return getUserByEmail(email);
}

/**
 * Create or update user
 * Note: Backend uses email as identifier
 */
export async function createOrUpdateUser(data: { email: string; name?: string }): Promise<User> {
  // Try to get existing user first
  try {
    const existingUser = await getUserByEmail(data.email);
    // If user exists and has updates, use PATCH endpoint
    if (data.name && data.name !== existingUser.name) {
      const response = await authFetch(`${BASE_URL}/users/${encodeURIComponent(data.email)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: data.name }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Failed to update user' }));
        throw new Error(err.message || 'Failed to update user');
      }

      return response.json();
    }
    return existingUser;
  } catch (error) {
    // User doesn't exist, create new one
    const response = await authFetch(`${BASE_URL}/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ message: 'Failed to create user' }));
      throw new Error(err.message || 'Failed to create user');
    }

    return response.json();
  }
}

/**
 * Get all users (admin function)
 */
export async function getAllUsers(): Promise<User[]> {
  const response = await authFetch(`${BASE_URL}/users`);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to fetch users' }));
    throw new Error(error.message || 'Failed to fetch users');
  }

  return response.json();
}

/**
 * Delete user by email
 */
export async function deleteUser(email: string): Promise<void> {
  const response = await authFetch(`${BASE_URL}/users/${encodeURIComponent(email)}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to delete user' }));
    throw new Error(error.message || 'Failed to delete user');
  }
}
