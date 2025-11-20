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
  const token = await fetchJwt();
  if (!token) {
    cachedToken = null;
    cachedExp = 0;
    return null;
  }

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
}

async function getToken(): Promise<string | null> {
  if (cachedToken && cachedExp && Date.now() / 1000 < cachedExp - 10) {
    return cachedToken;
  }
  return refreshToken();
}

export async function authFetch(input: RequestInfo, init: RequestInit = {}): Promise<Response> {
  const token = await getToken();
  const headers = new Headers(init.headers ?? undefined);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(input, { ...init, headers });

  if (res.status === 401) {
    // token may be expired or rotated, try once more
    cachedToken = null;
    cachedExp = 0;
    const newToken = await getToken();
    if (newToken) {
      headers.set('Authorization', `Bearer ${newToken}`);
      return fetch(input, { ...init, headers });
    }
  }

  return res;
}
