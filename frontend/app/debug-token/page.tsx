'use client';

import { useEffect, useState } from 'react';

interface TokenData {
  ok?: boolean;
  decoded?: {
    sub?: string;
    email?: string;
    iat?: number;
    exp?: number;
  };
  error?: string;
  [key: string]: unknown;
}

export default function TokenDebugPage() {
  const [tokenData, setTokenData] = useState<TokenData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadToken() {
      try {
        const res = await fetch('/api/auth/debug-token');
        const data = await res.json();
        setTokenData(data);
      } catch (err) {
        setTokenData({ error: String(err) });
      } finally {
        setLoading(false);
      }
    }
    loadToken();
  }, []);

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">JWT Token Debug</h1>
      <pre className="bg-gray-100 p-4 rounded overflow-auto">
        {JSON.stringify(tokenData, null, 2)}
      </pre>

      {tokenData?.ok && tokenData?.decoded && (
        <div className="mt-4">
          <h2 className="text-xl font-bold mb-2">Key Information:</h2>
          <ul className="list-disc list-inside">
            <li>
              <strong>sub (User ID):</strong>{' '}
              {tokenData.decoded.sub || 'MISSING - This is the problem!'}
            </li>
            <li>
              <strong>email:</strong> {tokenData.decoded.email || 'N/A'}
            </li>
            <li>
              <strong>iat (Issued At):</strong>{' '}
              {tokenData.decoded.iat
                ? new Date(tokenData.decoded.iat * 1000).toLocaleString()
                : 'N/A'}
            </li>
            <li>
              <strong>exp (Expires At):</strong>{' '}
              {tokenData.decoded.exp
                ? new Date(tokenData.decoded.exp * 1000).toLocaleString()
                : 'N/A'}
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
