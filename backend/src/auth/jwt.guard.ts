import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import type { Request } from 'express';
import type { JwtPayload } from 'jsonwebtoken';

type AuthenticatedRequest = Request & { user?: JwtPayload | string };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private authService: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const auth = req.headers['authorization'];
    if (!auth || typeof auth !== 'string' || !auth.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Authorization header');
    }

    const token = auth.slice(7);
    const payload = this.authService.verifyToken(token);
    (req as AuthenticatedRequest).user = payload;
    return true;
  }
}
