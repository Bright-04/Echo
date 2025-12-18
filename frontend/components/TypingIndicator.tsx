'use client';

import React from 'react';

interface TypingIndicatorProps {
  typingUsers: Array<{ userId: string; username: string }>;
}

export function TypingIndicator({ typingUsers }: TypingIndicatorProps) {
  if (typingUsers.length === 0) return null;

  const getTypingText = () => {
    if (typingUsers.length === 1) {
      return `${typingUsers[0].username} is typing...`;
    } else if (typingUsers.length === 2) {
      return `${typingUsers[0].username} and ${typingUsers[1].username} are typing...`;
    } else if (typingUsers.length === 3) {
      return `${typingUsers[0].username}, ${typingUsers[1].username}, and ${typingUsers[2].username} are typing...`;
    } else {
      return `${typingUsers.length} people are typing...`;
    }
  };

  return (
    <div className="px-4 py-2 text-sm text-muted-foreground italic flex items-center gap-2">
      <span>{getTypingText()}</span>
      <div className="flex gap-1">
        <span
          className="inline-block w-1.5 h-1.5 bg-current rounded-full animate-bounce motion-reduce:animate-none motion-reduce:opacity-60"
          style={{ animationDelay: '0ms' }}
        />
        <span
          className="inline-block w-1.5 h-1.5 bg-current rounded-full animate-bounce motion-reduce:animate-none motion-reduce:opacity-60"
          style={{ animationDelay: '150ms' }}
        />
        <span
          className="inline-block w-1.5 h-1.5 bg-current rounded-full animate-bounce motion-reduce:animate-none motion-reduce:opacity-60"
          style={{ animationDelay: '300ms' }}
        />
      </div>
    </div>
  );
}
