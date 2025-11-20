import { Injectable, UnauthorizedException } from '@nestjs/common';
import jwt, { JwtPayload } from 'jsonwebtoken';

@Injectable()
export class AuthService {
  /**
   * Verify a raw JWT using NEXTAUTH_SECRET and return decoded payload.
   * Throws UnauthorizedException when invalid.
   */
  verifyToken(token: string): JwtPayload | string {
    const secret = process.env.NEXTAUTH_SECRET;
    if (!secret) throw new Error('NEXTAUTH_SECRET not configured');
    try {
      return jwt.verify(token, secret) as JwtPayload | string;
    } catch (err) {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
