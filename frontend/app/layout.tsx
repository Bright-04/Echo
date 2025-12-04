'use client';

import React from 'react';
import './globals.css';
import { Toaster } from 'sonner';
import Providers from './providers';
import Sidebar from '../components/Sidebar';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { AuthGuard } from '../components/AuthGuard';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <AuthGuard>
            <LayoutContent>{children}</LayoutContent>
          </AuthGuard>
        </Providers>
      </body>
    </html>
  );
}

function LayoutContent({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ConnectionBanner />
      <div className="min-h-screen flex bg-slate-50">
        <Sidebar />
        <div className="flex-1">{children}</div>
      </div>
      <Toaster richColors position="top-right" />
    </>
  );
}
