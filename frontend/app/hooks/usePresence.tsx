'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useSession } from 'next-auth/react';

type PresenceStatus = 'online' | 'offline' | 'away';

interface UserPresence {
  userId: string;
  status: PresenceStatus;
  lastSeen?: string;
}

interface PresenceContextType {
  presenceMap: Map<string, UserPresence>;
  getUserPresence: (userId: string) => UserPresence | undefined;
  updatePresence: (userId: string, status: PresenceStatus, timestamp?: string) => void;
}

const PresenceContext = createContext<PresenceContextType | null>(null);

export function PresenceProvider({ children }: { children: ReactNode }) {
  const { data: session } = useSession();

  // Initialize with current user as online if session exists
  const [presenceMap, setPresenceMap] = useState<Map<string, UserPresence>>(() => {
    const map = new Map();
    // Will be properly initialized when session loads
    return map;
  });

  // Update current user's presence when session loads
  useEffect(() => {
    const user = session?.user as { id?: string } | undefined;
    const userId = user?.id;
    if (userId && typeof userId === 'string') {
      // Use queueMicrotask to defer setState until after render
      queueMicrotask(() => {
        setPresenceMap((prev) => {
          const next = new Map(prev);
          // Only set to online if not already set or if offline
          const existing = next.get(userId);
          if (!existing || existing.status === 'offline') {
            next.set(userId, {
              userId,
              status: 'online',
            });
          }
          return next;
        });
      });
    }
  }, [session?.user]);

  const updatePresence = (userId: string, status: PresenceStatus, timestamp?: string) => {
    setPresenceMap((prev) => {
      const next = new Map(prev);
      const existing = next.get(userId);
      next.set(userId, {
        userId,
        status,
        lastSeen: status === 'offline' ? timestamp : existing?.lastSeen,
      });
      return next;
    });
  };

  const getUserPresence = (userId: string) => {
    return presenceMap.get(userId);
  };

  return (
    <PresenceContext.Provider value={{ presenceMap, getUserPresence, updatePresence }}>
      {children}
    </PresenceContext.Provider>
  );
}

export function usePresence() {
  const context = useContext(PresenceContext);
  if (!context) {
    throw new Error('usePresence must be used within PresenceProvider');
  }
  return context;
}
