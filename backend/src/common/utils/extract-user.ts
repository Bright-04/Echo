import { ForbiddenException } from '@nestjs/common';

/**
 * JWT user payload type from NextAuth
 */
export type JwtUser = {
  sub?: string;
  email?: string;
  user?: { id?: string; email?: string };
};

/**
 * Extract and validate user ID from JWT payload.
 * Throws ForbiddenException if user ID is not found or invalid.
 *
 * @param jwtUser - JWT payload attached to request by AuthGuard
 * @returns Validated user ID string
 * @throws ForbiddenException if user ID is missing or invalid
 */
export function extractUserId(jwtUser: JwtUser | undefined): string {
  if (!jwtUser) {
    throw new ForbiddenException('User not authenticated');
  }

  const userId =
    jwtUser.sub ||
    (jwtUser.user && typeof jwtUser.user === 'object'
      ? (jwtUser.user as Record<string, unknown>).id
      : null);

  if (!userId || typeof userId !== 'string') {
    throw new ForbiddenException('User ID not found in token');
  }

  return userId;
}
