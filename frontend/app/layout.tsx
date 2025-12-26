'use client';

import React from 'react';
import './globals.css';

// Prevent static page generation for all pages since app requires authentication
export const dynamic = 'force-dynamic';
export const dynamicParams = true;

import { Toaster } from 'sonner';
import Providers from './providers';
import Sidebar from '../components/Sidebar';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { AuthGuard } from '../components/AuthGuard';
import { PageTransition } from '../components/PageTransition';
import { NavigationLoader } from '../components/NavigationLoader';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <title>Echo - Real-time Chat Application</title>
        <meta name="description" content="Fast, private, real-time chat application" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body suppressHydrationWarning>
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
      <NavigationLoader />
      <ConnectionBanner />
      <div className="min-h-screen flex bg-slate-50" suppressHydrationWarning>
        <Sidebar />
        <div className="flex-1" suppressHydrationWarning>
          <PageTransition>{children}</PageTransition>
        </div>
      </div>
      <Toaster richColors position="top-right" />
    </>
  );
}
