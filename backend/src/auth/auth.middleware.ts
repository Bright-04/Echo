import { Request, Response, NextFunction } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';

/**
 * Simple JWT auth middleware compatible with NextAuth JWT payloads.
 * Expects `Authorization: Bearer <token>` header. Verifies using
 * `process.env.NEXTAUTH_SECRET` and attaches `req.user` on success.
 */
type AuthenticatedRequest = Request & { user?: JwtPayload | string };

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers['authorization'];
  if (!auth || typeof auth !== 'string' || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, error: 'Missing Authorization header' });
  }

  const token = auth.slice(7);
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    return res.status(500).json({ ok: false, error: 'Server misconfiguration: NEXTAUTH_SECRET' });
  }

  try {
    const decoded = jwt.verify(token, secret) as JwtPayload | string;
    // attach to request for downstream handlers with a typed request
    (req as AuthenticatedRequest).user = decoded;
    return next();
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return res.status(401).json({ ok: false, error: 'Invalid or expired token', detail });
  }
}
