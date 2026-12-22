const customMediaHosts = [];
for (const rawUrl of [process.env.R2_PUBLIC_URL, process.env.R2_PUBLIC_DOMAIN, process.env.NEXT_PUBLIC_R2_PUBLIC_URL]) {
  if (!rawUrl) continue;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname && !customMediaHosts.includes(parsed.hostname)) {
      customMediaHosts.push(parsed.hostname);
    }
  } catch {
    // Ignore malformed optional URL
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: '**.r2.dev',
      },
      {
        protocol: 'https',
        hostname: 'rkacademy.lk',
      },
      {
        protocol: 'https',
        hostname: '**.rkacademy.lk',
      },
      ...customMediaHosts.map((hostname) => ({
        protocol: 'https',
        hostname,
      })),
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
        ],
      },
    ];
  },
};

export default nextConfig;
