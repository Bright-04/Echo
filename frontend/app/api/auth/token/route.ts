/**
 * Server API route: /api/auth/token
 *
 * Purpose: Expose the server-side NextAuth JWT payload for client-side code
 * when needed (e.g. to send an Authorization header to backend APIs).
 *
 * Public API:
 * - GET -> { ok: true, token: Record } (200) when present
 * - GET -> { ok: false, token: null } (401) when no token
 * - GET -> { ok: false, error } (500) on server error
 *
 * Notes:
 * - This endpoint uses `getToken` from `next-auth/jwt` and reads
 *   `process.env.NEXTAUTH_SECRET`. It fails fast if the token is missing.
 */

import { NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';

export async function GET(req: Request) {
  try {
    // Request the raw compact JWT string so the frontend can send it
    // as `Authorization: Bearer <token>` to backend APIs.
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET, raw: true });
    if (!token) {
      return NextResponse.json({ ok: false, token: null }, { status: 401 });
    }
    // Return the raw token string
    return NextResponse.json({ ok: true, token });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
