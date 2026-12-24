import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Without these, `next dev` writes an AGENTS.md file at the root.
  agentRules: false,
  images: { formats: ['image/avif', 'image/webp'] },
  // TypeScript 7 has no JavaScript compiler API, so type checking runs through its CLI.
  experimental: { useTypeScriptCli: true, agentUpgrade: false },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" }
        ]
      }
    ];
  }
};

export default createNextIntlPlugin()(nextConfig);
