import path from 'node:path';
import { config } from 'dotenv';
import type { NextConfig } from 'next';

// The monorepo keeps a single .env at the repo root.
config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

const nextConfig: NextConfig = {
  compiler: {
    // Strip console.* calls from production bundles.
    removeConsole: process.env.NODE_ENV === 'production',
  },
};

export default nextConfig;
