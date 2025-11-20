import { Injectable, UnauthorizedException } from '@nestjs/common';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthService {
  constructor(private config: ConfigService) {}

  /**
   * Verify a raw JWT using NEXTAUTH_SECRET and return decoded payload.
   * Throws UnauthorizedException when invalid.
   */
  verifyToken(token: string): JwtPayload | string {
    const secret =
      this.config.get<string>('nextAuthSecret') || this.config.get<string>('NEXTAUTH_SECRET');
    if (!secret) throw new Error('NEXTAUTH_SECRET not configured');
    try {
      return jwt.verify(token, secret) as JwtPayload | string;
    } catch (err) {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
