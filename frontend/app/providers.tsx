'use client';

import React from 'react';
import { SessionProvider } from 'next-auth/react';
import { PresenceProvider } from './hooks/usePresence';

/**
 * App-level providers. Keeps `layout.tsx` minimal while enabling client-side
 * providers such as NextAuth's `SessionProvider` and `PresenceProvider`.
 */
export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <PresenceProvider>{children}</PresenceProvider>
    </SessionProvider>
  );
}
