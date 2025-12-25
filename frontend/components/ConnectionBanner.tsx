'use client';

import { useBackendStatus } from '../app/hooks/useBackendStatus';
import { AlertCircle, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ConnectionBanner() {
  const status = useBackendStatus(15000); // Check every 15 seconds
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Only show banner if disconnected
    if (!status.isConnected) {
      queueMicrotask(() => setShow(true));
    } else {
      // Wait 2 seconds before hiding to avoid flashing
      const timer = setTimeout(() => setShow(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [status.isConnected]);

  if (!show) return null;

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-50 ${
        status.isConnected ? 'bg-green-600' : 'bg-red-600'
      } text-white px-4 py-2 flex items-center justify-center gap-2 text-sm shadow-lg`}
    >
      {status.isConnected ? (
        <>
          <Wifi className="h-4 w-4" />
          <span>Connected to backend</span>
        </>
      ) : (
        <>
          <WifiOff className="h-4 w-4" />
          <AlertCircle className="h-4 w-4" />
          <span>
            Cannot connect to backend server. Please check your connection or contact support.
          </span>
          {status.error && <span className="text-xs opacity-80">({status.error})</span>}
        </>
      )}
    </div>
  );
}
