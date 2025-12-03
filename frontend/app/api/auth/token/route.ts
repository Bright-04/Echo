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

import { NextResponse, NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import jwt from 'jsonwebtoken';

export async function GET(req: Request) {
  try {
    // Get the decoded token payload from NextAuth. When NextAuth uses
    // encrypted tokens, `raw: true` returns a JWE which the backend
    // cannot verify with `jsonwebtoken.verify`. We therefore request
    // the decoded payload (`raw: false`) and re-sign it into a compact
    // JWS using the shared NEXTAUTH_SECRET so the backend can verify it.
    // `getToken` expects a Next.js `NextRequest` or similar server-side request
    // shape; cast the Web `Request` to `NextRequest` for the call.
    const payload = await getToken({
      req: req as unknown as NextRequest,
      secret: process.env.NEXTAUTH_SECRET,
      raw: false,
    });
    if (!payload) {
      return NextResponse.json({ ok: false, token: null }, { status: 401 });
    }

    try {
      const secret = process.env.NEXTAUTH_SECRET || '';
      // Sign with explicit algorithm and options to match backend expectations
      const signed = jwt.sign(payload as object, secret, {
        algorithm: 'HS256',
        // Don't set expiresIn here since payload already has exp from NextAuth
      });
      return NextResponse.json({ ok: true, token: signed });
    } catch (err) {
      console.error('Failed to sign token:', err);
      return NextResponse.json(
        {
          ok: false,
          error: 'Failed to sign token',
          details: err instanceof Error ? err.message : String(err),
        },
        { status: 500 },
      );
    }
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
