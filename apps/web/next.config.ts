import path from 'node:path';
import { config } from 'dotenv';
import type { NextConfig } from 'next';

// The monorepo keeps a single .env at the repo root.
config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

// Where the NestJS API listens. Only this server talks to it directly.
const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  // The Docker image is built with NEXT_OUTPUT=standalone: Next.js then
  // writes a self-contained server with only the files it needs. The
  // tracing root is the repo root, so the workspace packages are included.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  outputFileTracingRoot: path.resolve(process.cwd(), '../..'),

  // The browser calls /api/backend/..., and Next.js forwards the request to
  // the NestJS API. Same origin for the browser, so the session cookie is
  // sent along and no CORS setup is needed.
  async rewrites() {
    return [{ source: '/api/backend/:path*', destination: `${apiUrl}/:path*` }];
  },

  compiler: {
    // Strip console.* calls from production bundles.
    removeConsole: process.env.NODE_ENV === 'production',
  },
};

export default nextConfig;
