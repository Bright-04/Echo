/**
 * Debug endpoint to inspect JWT token payload
 * This helps diagnose JWT configuration issues
 */

import { NextResponse, NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import jwt from 'jsonwebtoken';

export async function GET(req: Request) {
  try {
    // Get the decoded token payload from NextAuth
    const payload = await getToken({
      req: req as unknown as NextRequest,
      secret: process.env.NEXTAUTH_SECRET,
      raw: false,
    });

    if (!payload) {
      return NextResponse.json(
        {
          ok: false,
          error: 'No session found',
          message: 'User is not authenticated',
        },
        { status: 401 },
      );
    }

    // Sign the token (same as /api/auth/token does)
    const secret = process.env.NEXTAUTH_SECRET || '';
    const signed = jwt.sign(payload as object, secret);

    // Decode it back to verify
    let decoded;
    try {
      decoded = jwt.verify(signed, secret);
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Token verification failed',
          details: err instanceof Error ? err.message : String(err),
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      message: 'Token is valid',
      payload: payload,
      tokenPreview: `${signed.substring(0, 50)}...`,
      decoded: decoded,
      secretPresent: !!process.env.NEXTAUTH_SECRET,
      secretPreview: process.env.NEXTAUTH_SECRET
        ? `${process.env.NEXTAUTH_SECRET.substring(0, 10)}...`
        : 'NOT SET',
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: String(err),
        message: 'Failed to debug token',
      },
      { status: 500 },
    );
  }
}
