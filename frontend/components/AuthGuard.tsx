'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface AuthGuardProps {
  children: React.ReactNode;
}

// Routes that don't require authentication
const PUBLIC_ROUTES = ['/', '/signin', '/signup'];

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { status } = useSession();

  useEffect(() => {
    // Check if current route requires authentication
    const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

    if (status === 'loading') {
      return;
    }

    if (status === 'unauthenticated' && !isPublicRoute) {
      toast.error('Authentication required', {
        description: 'Please sign in to access this page.',
      });
      router.push('/');
    }
  }, [status, pathname, router]);

  // Check if current route requires authentication
  const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

  // Show loading state while checking authentication (only for initial load)
  if (status === 'loading') {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-background"
        suppressHydrationWarning
      >
        <div className="flex flex-col items-center gap-3" suppressHydrationWarning>
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  // Don't render protected content for unauthenticated users
  if (status === 'unauthenticated' && !isPublicRoute) {
    return null;
  }

  return <>{children}</>;
}
