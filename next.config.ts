import type { NextConfig } from 'next';
const config: NextConfig = {
  trailingSlash: true,
  poweredByHeader: false,
  devIndicators: false,
  experimental: { cssChunking: 'graph' },
  allowedDevOrigins: [
    'story-italia-easily-january.trycloudflare.com',
    '*.trycloudflare.com',
    '*.loca.lt',
    'localhost',
    '127.0.0.1',
  ],
  images: { qualities: [75, 82, 85, 95], formats: ['image/avif', 'image/webp'], deviceSizes: [320, 640, 750, 828, 1080, 1200, 1440, 1920, 2400, 2880] },
  async rewrites() {
    return [{ source: '/concepts/:slug/', destination: '/concepts/:slug/index.html' }];
  },
};
export default config;
