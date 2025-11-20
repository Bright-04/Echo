'use client';

import React from 'react';
import { signIn, signOut, useSession } from 'next-auth/react';

export default function SignInPage() {
  const { data: session, status } = useSession();

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="p-8 bg-white rounded shadow-md w-full max-w-md">
        <h1 className="text-2xl font-semibold mb-4">Sign in to Echo</h1>

        {status === 'loading' ? (
          <p>Loading...</p>
        ) : session?.user ? (
          <div>
            <p className="mb-4">
              Signed in as <strong>{session.user.email}</strong>
            </p>
            <button className="px-4 py-2 bg-red-500 text-white rounded" onClick={() => signOut()}>
              Sign out
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              className="w-full px-4 py-2 bg-blue-600 text-white rounded"
              onClick={() => signIn('google')}
            >
              Sign in with Google
            </button>

            <button className="w-full px-4 py-2 border rounded" onClick={() => signIn('github')}>
              Sign in with GitHub
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
