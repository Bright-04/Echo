import React from 'react';
import './globals.css';
import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import Providers from './providers';
import Sidebar from '../components/Sidebar';
import { ConnectionBanner } from '../components/ConnectionBanner';

export const metadata: Metadata = {
  title: 'Echo | Home',
  description: 'Minimal Next.js 15 starter for Echo project.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <ConnectionBanner />
          <div className="min-h-screen flex bg-slate-50">
            <Sidebar />
            <div className="flex-1">{children}</div>
          </div>
          <Toaster richColors position="top-right" />
        </Providers>
      </body>
    </html>
  );
}
