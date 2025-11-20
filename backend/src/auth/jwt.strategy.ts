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
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(@Inject(configuration.KEY) private appConfig: ConfigType<typeof configuration>) {
    const secret = appConfig.nextAuthSecret;
    if (!secret) {
      // Fail early with a clear message instead of letting passport throw a generic error
      throw new Error('NEXTAUTH_SECRET is not set. Configure NEXTAUTH_SECRET in your environment.');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  validate(payload: JwtPayload | string) {
    if (!payload) throw new UnauthorizedException('Invalid token');
    return payload;
  }
}
