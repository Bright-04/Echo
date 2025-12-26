/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Suppress telemetry for CI/CD builds
  experimental: {
    disablePostcssPresetEnv: false,
  },
  // Suppress lockfile warnings in monorepo
  outputFileTracingRoot: undefined,
  // Ensure environment variables are available
  env: {
    NEXT_PUBLIC_BACKEND_URL: process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000',
  },
};

module.exports = nextConfig;
