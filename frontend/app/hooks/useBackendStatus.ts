'use client';

import { useState, useEffect } from 'react';

export interface ConnectionStatus {
  isConnected: boolean;
  lastChecked: Date | null;
  error: string | null;
}

/**
 * Hook to monitor backend connection status
 * Polls the /health endpoint periodically
 */
export function useBackendStatus(intervalMs: number = 30000) {
  const [status, setStatus] = useState<ConnectionStatus>({
    isConnected: true, // Optimistic initial state
    lastChecked: null,
    error: null,
  });

  useEffect(() => {
    const checkConnection = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000'}/health`,
          {
            method: 'GET',
            cache: 'no-store',
          },
        );

        if (response.ok) {
          setStatus({
            isConnected: true,
            lastChecked: new Date(),
            error: null,
          });
        } else {
          setStatus({
            isConnected: false,
            lastChecked: new Date(),
            error: `Backend returned ${response.status}`,
          });
        }
      } catch (error) {
        setStatus({
          isConnected: false,
          lastChecked: new Date(),
          error: error instanceof Error ? error.message : 'Connection failed',
        });
      }
    };

    // Check immediately on mount
    checkConnection();

    // Then check periodically
    const interval = setInterval(checkConnection, intervalMs);

    return () => clearInterval(interval);
  }, [intervalMs]);

  return status;
}
