import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { ConfigType } from '@nestjs/config';
import { configuration } from '../config/configuration';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthService {
  constructor(
    @Inject(configuration.KEY) private appConfig: ConfigType<typeof configuration>,
    private usersService: UsersService,
  ) {}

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

  /**
   * Validate username/email and password, return user if valid
   */
  async validateUser(username: string, password: string) {
    const user = await this.usersService.findByEmailOrUsername(username);
    if (!user) {
      return null;
    }

    const isValid = await this.usersService.validatePassword(user, password);
    if (!isValid) {
      return null;
    }

    // Return user without password
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _, ...result } = user;
    return result;
  }
}
