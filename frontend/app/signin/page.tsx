'use client';

import React from 'react';
import { signIn, signOut, useSession } from 'next-auth/react';
import type { SignInResponse } from 'next-auth/react';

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

            <div className="pt-4">
              <p className="text-sm text-gray-600 mb-2">Or sign in with email (dev only)</p>
              <CredentialsForm />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function CredentialsForm() {
  const [email, setEmail] = React.useState('you@example.com');
  const [password, setPassword] = React.useState('password');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = (await signIn('credentials', { redirect: false, email, password })) as
        | SignInResponse
        | undefined;
      if (res && res.error) {
        setError(res.error);
      }
    } catch (err: unknown) {
      const e = err as unknown;
      setError(String((e as Error)?.message ?? String(e)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <input
        className="w-full border px-3 py-2 rounded"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
      />
      <input
        className="w-full border px-3 py-2 rounded"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="password"
      />
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div className="flex items-center gap-2">
        <button className="px-4 py-2 bg-green-600 text-white rounded" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </div>
    </form>
  );
}
