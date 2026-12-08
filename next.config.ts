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
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        ],
      },
      {
        source: '/:folder(3d|portrait|fonts|images|generated/optimized)/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/:folder(audio|video)/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
    ];
  },
  async rewrites() {
    return [{ source: '/concepts/:slug/', destination: '/concepts/:slug/index.html' }];
  },
};
export default config;
