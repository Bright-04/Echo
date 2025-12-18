'use client';

import { signOut } from 'next-auth/react';
import { Button } from '@/components/ui/button';

export default function ForceReauthPage() {
  const handleForceReauth = async () => {
    // Sign out completely
    await signOut({ redirect: false });

    // Wait a moment
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Clear all session data
    if (typeof window !== 'undefined') {
      // Clear localStorage
      localStorage.clear();

      // Clear sessionStorage
      sessionStorage.clear();

      // Clear all cookies
      document.cookie.split(';').forEach((c) => {
        document.cookie = c
          .replace(/^ +/, '')
          .replace(/=.*/, '=;expires=' + new Date().toUTCString() + ';path=/');
      });
    }

    // Wait another moment
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Redirect to sign in
    window.location.href = '/api/auth/signin';
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg">
        <h1 className="text-2xl font-bold mb-4 text-center">Authentication Reset Required</h1>

        <div className="mb-6 text-gray-600 space-y-2">
          <p>
            Your JWT token is missing the required{' '}
            <code className="bg-gray-100 px-1 rounded">sub</code> field (user ID), which causes 401
            Unauthorized errors.
          </p>
          <p>
            This happened because the token was created before we fixed the authentication
            configuration.
          </p>
          <p className="font-semibold">Click the button below to:</p>
          <ul className="list-disc list-inside pl-4 space-y-1">
            <li>Clear your current session completely</li>
            <li>Delete all cookies and cached data</li>
            <li>Redirect you to sign in again</li>
          </ul>
          <p className="text-sm text-amber-600">
            After signing in again, your token will be created correctly and authentication will
            work.
          </p>
        </div>

        <Button
          onClick={handleForceReauth}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3"
        >
          Reset Authentication & Sign In
        </Button>

        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-500 text-center">
            This will not delete any of your data - only your authentication session.
          </p>
        </div>
      </div>
    </div>
  );
}
