import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
        'web-worker': false,
      };
    }
    return config;
  },
  turbopack: {
    resolveAlias: {
      'web-worker': './src/lib/empty-module.ts',
    },
  },
};

export default nextConfig;
