/*
 * Simple API client wrapper that automatically attaches NextAuth raw JWT
 * (fetched from `/api/auth/token`) as `Authorization: Bearer <token>`.
 *
 * Behavior:
 * - Caches token in-memory until expiry (uses `exp` from token payload)
 * - Attaches `Authorization` header when token is present
 * - On 401, clears cache and retries once (useful when token rotated)
 *
 * Usage:
 * import { authFetch } from '@/lib/apiClient';
 * const res = await authFetch('/api/protected');
 */

import { fetchJwt } from './useJwt';

let cachedToken: string | null = null;
let cachedExp = 0; // unix seconds

async function refreshToken(): Promise<string | null> {
  try {
    const token = await fetchJwt();
    if (!token) {
      // eslint-disable-next-line no-console
      console.warn(
        'authFetch: No JWT token available from /api/auth/token - user may not be authenticated or session expired',
      );
      cachedToken = null;
      cachedExp = 0;
      return null;
    }
    // eslint-disable-next-line no-console
    console.log('authFetch: JWT token refreshed successfully');

    // try to decode exp from JWT without external deps
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1]));
        if (payload && payload.exp) cachedExp = Number(payload.exp);
      }
    } catch {
      cachedExp = 0;
    }

    cachedToken = token;
    return cachedToken;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('authFetch: Failed to fetch JWT token:', error);
    cachedToken = null;
    cachedExp = 0;
    return null;
  }
}

async function getToken(): Promise<string | null> {
  if (cachedToken && cachedExp && Date.now() / 1000 < cachedExp - 10) {
    return cachedToken;
  }
  return refreshToken();
}

export async function authFetch(
  input: RequestInfo,
  init: RequestInit = {},
  retryCount = 0,
): Promise<Response> {
  const maxRetries = 2;

  try {
    const token = await getToken();
    const headers = new Headers(init.headers ?? undefined);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
      if (process.env.NODE_ENV === 'development') {
        // eslint-disable-next-line no-console
        console.log(
          `authFetch: Making request to ${input} with token (${token.substring(0, 20)}...)`,
        );
      }
    } else {
      // eslint-disable-next-line no-console
      console.warn(`authFetch: No token available, request to ${input} will be unauthenticated`);
      // eslint-disable-next-line no-console
      console.warn(
        'authFetch: You need to sign in. Visit /api/auth/token to check session status.',
      );
    }

    const res = await fetch(input, { ...init, headers });

    // Log response for debugging
    if (!res.ok) {
      // eslint-disable-next-line no-console
      console.error(`authFetch: Request failed with ${res.status} ${res.statusText} for ${input}`, {
        hasToken: !!token,
        tokenPreview: token ? `${token.substring(0, 30)}...` : 'none',
      });

      if (res.status === 401 && !token) {
        // eslint-disable-next-line no-console
        console.error(
          'authFetch: 401 Unauthorized - No JWT token available. Please sign in at the sidebar or homepage.',
        );
      }
    }

    // Handle 401 Unauthorized - token expired or invalid
    if (res.status === 401 && retryCount < maxRetries) {
      // Clear cached token and retry with fresh token
      cachedToken = null;
      cachedExp = 0;
      const newToken = await getToken();
      if (newToken) {
        headers.set('Authorization', `Bearer ${newToken}`);
        return fetch(input, { ...init, headers });
      }
    }

    return res;
  } catch (error) {
    // Handle network errors with retry logic
    if (retryCount < maxRetries) {
      // Wait briefly before retrying (exponential backoff)
      await new Promise((resolve) => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
      return authFetch(input, init, retryCount + 1);
    }
    // Re-throw after max retries
    throw error;
  }
}
