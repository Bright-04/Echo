import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigType } from '@nestjs/config';
import type { JwtPayload } from 'jsonwebtoken';
import { configuration } from '../config/configuration';

/**
 * Passport JWT strategy that reads the token from Authorization header
 * and verifies it using NEXTAUTH_SECRET. On success, the JWT payload
 * is returned and attached to `req.user` by Passport.
 *
 * Expected JWT payload structure:
 * - sub: User ID (required)
 * - email: User email (optional, for backward compatibility)
 * - iat: Issued at timestamp
 * - exp: Expiration timestamp
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(@Inject(configuration.KEY) private appConfig: ConfigType<typeof configuration>) {
    const secret = appConfig.nextAuthSecret;
    if (!secret) {
      // Fail early with a clear message instead of letting passport throw a generic error
      throw new Error('NEXTAUTH_SECRET is not set. Configure NEXTAUTH_SECRET in your environment.');
    }

    console.log('JwtStrategy: Initializing with secret:', secret.substring(0, 10) + '...');

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
      algorithms: ['HS256'], // Explicitly specify algorithm
      passReqToCallback: false,
    });
  }

  validate(payload: JwtPayload | string) {
    if (!payload) {
      console.error('JwtStrategy: Token payload is empty or invalid');
      throw new UnauthorizedException('Invalid token');
    }

    // Validate payload structure
    if (typeof payload === 'object') {
      if (!payload.sub) {
        console.error('JwtStrategy: Token missing required "sub" field');
        throw new UnauthorizedException('Invalid token: missing user identifier');
      }

      console.log('JwtStrategy: Token validated successfully', {
        sub: payload.sub,
        email: payload.email || 'not provided',
        iat: payload.iat,
        exp: payload.exp,
      });
    }

    return payload;
  }
}
