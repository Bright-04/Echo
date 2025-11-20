/**
 * Client helper to fetch the current server-side NextAuth JWT payload.
 *
 * Purpose: simple wrapper used by UI or services that need access to the
 * token payload (for example to send it as an Authorization header to
 * backend APIs). This keeps token-fetching behavior centralized.
 *
 * Public API:
 * - `fetchJwt(): Promise<Record<string, any>>` — resolves to token payload.
 *
 * Usage:
 * ```ts
 * import { fetchJwt } from '@/lib/useJwt';
 * const token = await fetchJwt();
 * ```
 */

export async function fetchJwt(): Promise<Record<string, unknown> | null> {
  const res = await fetch('/api/auth/token', { cache: 'no-store' });
  if (!res.ok) {
    if (res.status === 401) return null;
    throw new Error(`Failed to fetch JWT: ${res.status} ${res.statusText}`);
  }
  const body: { token?: Record<string, unknown> | null } = await res.json();
  return body.token ?? null;
}
