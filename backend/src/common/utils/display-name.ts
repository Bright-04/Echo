type Named = { name?: string | null; username?: string | null; email?: string | null };

export function displayName(user: Named | null | undefined): string {
  return user?.name || user?.username || user?.email?.split('@')[0] || 'Unknown';
}
