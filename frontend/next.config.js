const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Self-contained server for the Docker runner stage.
  output: 'standalone',
  // Monorepo: trace hoisted dependencies from the repository root.
  outputFileTracingRoot: path.join(__dirname, '..'),
  // Linting runs in CI on the whole repository; do not run it again inside the build.
  eslint: { ignoreDuringBuilds: true },
};

module.exports = nextConfig;
