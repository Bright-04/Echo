'use client';

import React from 'react';
import { usePresence } from '../app/hooks/usePresence';
import { formatDistanceToNow } from 'date-fns';

interface PresenceBadgeProps {
  userId: string;
  showText?: boolean;
  className?: string;
}

export function PresenceBadge({ userId, showText = false, className = '' }: PresenceBadgeProps) {
  const { getUserPresence } = usePresence();

  // Safe access with error handling
  let presence: ReturnType<typeof getUserPresence>;
  try {
    presence = getUserPresence?.(userId);
  } catch (error) {
    console.error('Error getting presence for user:', userId, error);
    presence = undefined;
  }

  const status = presence?.status || 'offline';

  const getStatusColor = () => {
    switch (status) {
      case 'online':
        return 'bg-green-500';
      case 'away':
        return 'bg-yellow-500';
      case 'offline':
        return 'bg-gray-400';
      default:
        return 'bg-gray-400';
    }
  };

  const getLastSeenText = () => {
    if (status === 'online') return 'Online';
    if (status === 'away') return 'Away';
    if (presence?.lastSeen) {
      try {
        return `Last seen ${formatDistanceToNow(new Date(presence.lastSeen), { addSuffix: true })}`;
      } catch {
        return 'Offline';
      }
    }
    return 'Offline';
  };

  if (showText) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <span className={`inline-block w-2 h-2 rounded-full ${getStatusColor()}`} />
        <span className="text-xs text-muted-foreground">{getLastSeenText()}</span>
      </div>
    );
  }

  return (
    <span
      className={`inline-block w-3 h-3 rounded-full ${getStatusColor()} border-2 border-background ${className}`}
      title={getLastSeenText()}
    />
  );
}
