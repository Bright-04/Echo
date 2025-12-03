import { NextResponse } from 'next/server';

const startTime = Date.now();

export async function GET() {
  const uptime = Math.floor((Date.now() - startTime) / 1000);

  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime,
    environment: process.env.NODE_ENV || 'development',
    backend: {
      configured: !!process.env.NEXT_PUBLIC_BACKEND_URL,
      url: process.env.NEXT_PUBLIC_BACKEND_URL || 'not configured',
      status: 'unknown',
      error: undefined as string | undefined,
    },
  };

  // Try to reach backend health endpoint
  try {
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || process.env.BACKEND_URL;
    if (backendUrl) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000); // 3s timeout

      const response = await fetch(`${backendUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
        },
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const backendHealth = await response.json();
        health.backend.status = 'healthy';
        health.backend = {
          ...health.backend,
          ...backendHealth,
        };
      } else {
        health.backend.status = 'unhealthy';
      }
    }
  } catch (error) {
    health.backend.status = 'unreachable';
    if (error instanceof Error) {
      health.backend.error = error.message;
    }
  }

  const statusCode = health.backend.status === 'healthy' ? 200 : 503;

  return NextResponse.json(health, { status: statusCode });
}
