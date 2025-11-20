'use client';

import React from 'react';
import { SessionProvider } from 'next-auth/react';

/**
 * App-level providers. Keeps `layout.tsx` minimal while enabling client-side
 * providers such as NextAuth's `SessionProvider`.
 */
export default function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
