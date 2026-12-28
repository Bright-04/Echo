import { Controller, Get, Req, UseGuards, Inject } from '@nestjs/common';
import type { Request } from 'express';
import type { JwtPayload } from 'jsonwebtoken';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users/users.service';
import { toUserProfile } from './users/user.mapper';

type AuthenticatedRequest = Request & { user?: JwtPayload | string };

@UseGuards(AuthGuard('jwt'))
@Controller('api/protected')
export class ProtectedController {
  constructor(@Inject(UsersService) private usersService: UsersService) {}

  @Get()
  async getProtected(@Req() req: AuthenticatedRequest) {
    const payload = req.user ?? null;
    // If JWT contains a user email, fetch the full profile from DB for convenience
    try {
      // Safely extract `user.email` from the JWT payload without using `any`.
      let email: string | null = null;
      if (payload && typeof payload === 'object') {
        const obj = payload as JwtPayload;
        if (obj.user && typeof obj.user === 'object' && obj.user !== null) {
          const userObj = obj.user as Record<string, unknown>;
          const maybeEmail = userObj.email;
          if (typeof maybeEmail === 'string') email = maybeEmail;
        }
      }

      if (email) {
        const dbUser = await this.usersService.findByEmail(email);
        return { ok: true, user: dbUser ? toUserProfile(dbUser) : payload };
      }
    } catch (e) {
      // ignore DB errors and fall back to returning raw payload
    }

    return { ok: true, user: payload };
  }
}
