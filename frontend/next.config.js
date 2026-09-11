/** @type {import('next').NextConfig} */

// Validate and clean backend URL
function getValidBackendUrl() {
  const url = process.env.NEXT_PUBLIC_BACKEND_URL;

  // Check if URL is valid and complete
  if (url && url !== 'https://' && url !== 'http://' && url.includes('://')) {
    try {
      new URL(url); // Validate URL
      return url;
    } catch {
      console.warn('Invalid NEXT_PUBLIC_BACKEND_URL provided:', url);
    }
  }

  // Return undefined to use fallback in code
  return undefined;
}

const nextConfig = {
  reactStrictMode: true,
  // Suppress telemetry for CI/CD builds
  experimental: {
    disablePostcssPresetEnv: false,
  },
  // Suppress lockfile warnings in monorepo
  outputFileTracingRoot: undefined,
  // Only set env var if it's valid, otherwise let code use fallback
  env: {
    NEXT_PUBLIC_BACKEND_URL: getValidBackendUrl(),
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

module.exports = nextConfig;
