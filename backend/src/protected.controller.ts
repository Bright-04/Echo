import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import type { JwtPayload } from 'jsonwebtoken';
import { JwtAuthGuard } from './auth/jwt.guard';

type AuthenticatedRequest = Request & { user?: JwtPayload | string };

@UseGuards(JwtAuthGuard)
@Controller('api/protected')
export class ProtectedController {
  @Get()
  getProtected(@Req() req: AuthenticatedRequest) {
    const user = req.user ?? null;
    return { ok: true, user };
  }
}
