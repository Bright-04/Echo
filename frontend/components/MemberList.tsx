'use client';

import React from 'react';
import { PresenceBadge } from './PresenceBadge';

interface Member {
  id: string;
  userId: string;
  user?: {
    id: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    avatarUrl?: string | null;
  };
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
}

interface MemberListProps {
  members: Member[];
  className?: string;
}

export function MemberList({ members, className = '' }: MemberListProps) {
  const getRoleColor = (role: string) => {
    switch (role) {
      case 'OWNER':
        return 'text-amber-600 dark:text-amber-400';
      case 'ADMIN':
        return 'text-blue-600 dark:text-blue-400';
      default:
        return 'text-muted-foreground';
    }
  };

  const getRoleBadge = (role: string) => {
    if (role === 'OWNER') return '👑';
    if (role === 'ADMIN') return '⭐';
    return null;
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <h3 className="text-sm font-semibold text-muted-foreground uppercase px-2">
        Members — {members.length}
      </h3>
      <ul className="space-y-1">
        {members.map((member) => {
          const user = member.user;
          const displayName = user?.name || user?.username || user?.email || 'Unknown';
          const roleBadge = getRoleBadge(member.role);

          return (
            <li
              key={member.id}
              className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-accent transition-colors cursor-pointer group"
            >
              <div className="relative flex-shrink-0">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={displayName}
                    className="w-8 h-8 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-xs font-semibold text-primary">
                      {displayName.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className="absolute -bottom-0.5 -right-0.5">
                  <PresenceBadge userId={member.userId} />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  {roleBadge && <span className="text-sm">{roleBadge}</span>}
                  <p className="text-sm font-medium truncate">{displayName}</p>
                </div>
                <PresenceBadge userId={member.userId} showText className="text-xs" />
              </div>
              {member.role !== 'MEMBER' && (
                <span
                  className={`text-xs font-medium px-1.5 py-0.5 rounded ${getRoleColor(member.role)}`}
                >
                  {member.role}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
