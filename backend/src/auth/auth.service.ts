import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { ConfigType } from '@nestjs/config';
import { configuration } from '../config/configuration';

@Injectable()
export class AuthService {
  constructor(@Inject(configuration.KEY) private appConfig: ConfigType<typeof configuration>) {}

  /**
   * Verify a raw JWT using NEXTAUTH_SECRET and return decoded payload.
   * Throws UnauthorizedException when invalid.
   */
  verifyToken(token: string): JwtPayload | string {
    const secret = this.appConfig.nextAuthSecret;
    if (!secret) throw new Error('NEXTAUTH_SECRET not configured');
    try {
      return jwt.verify(token, secret) as JwtPayload | string;
    } catch (err) {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
