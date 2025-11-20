import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { JwtPayload } from 'jsonwebtoken';

type AuthenticatedRequest = Request & { user?: JwtPayload | string };

@Controller('api/protected')
export class ProtectedController {
  @Get()
  getProtected(@Req() req: AuthenticatedRequest) {
    const user = req.user ?? null;
    return { ok: true, user };
  }
}
