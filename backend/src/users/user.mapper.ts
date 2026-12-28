import type { User } from '@prisma/client';

export type UserProfile = Pick<
  User,
  'id' | 'email' | 'username' | 'name' | 'avatarUrl' | 'createdAt'
>;

/** What a user may see about themselves. Fields are listed so new columns stay private. */
export function toUserProfile(user: User): UserProfile {
  const { id, email, username, name, avatarUrl, createdAt } = user;
  return { id, email, username, name, avatarUrl, createdAt };
}
