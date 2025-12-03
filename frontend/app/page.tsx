'use client';

import React from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/Button';
import { ServerIcon, Plus, Link2, LogIn } from 'lucide-react';

export default function Home() {
  const { data: session } = useSession();

  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
      <div className="text-center max-w-3xl">
        {/* Hero Section */}
        <div className="mb-12">
          <h1 className="text-6xl font-bold mb-4 text-foreground">Welcome to Echo</h1>
          <p className="text-xl text-muted-foreground mb-8">
            A modern collaboration platform for real-time communication
          </p>
          <p className="text-muted-foreground">
            Create servers, organize channels, and collaborate with your team in real-time
          </p>
        </div>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
          {!session?.user && (
            <Link href="/signin">
              <Button size="lg" className="w-full sm:w-auto">
                <LogIn className="mr-2 h-5 w-5" />
                Sign In to Get Started
              </Button>
            </Link>
          )}
          {session?.user && (
            <>
              <Link href="/servers">
                <Button size="lg" className="w-full sm:w-auto">
                  <ServerIcon className="mr-2 h-5 w-5" />
                  Browse Servers
                </Button>
              </Link>
              <Link href="/join">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  <Link2 className="mr-2 h-5 w-5" />
                  Join Server
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="p-6 rounded-lg border bg-card">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <ServerIcon className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Create Servers</h3>
            <p className="text-sm text-muted-foreground">
              Set up your own server and invite team members with secure invite links
            </p>
          </div>

          <div className="p-6 rounded-lg border bg-card">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Plus className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Organize Channels</h3>
            <p className="text-sm text-muted-foreground">
              Create text and voice channels to organize your conversations
            </p>
          </div>

          <div className="p-6 rounded-lg border bg-card">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Link2 className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Collaborate</h3>
            <p className="text-sm text-muted-foreground">
              Real-time messaging, voice calls, and seamless team collaboration
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
