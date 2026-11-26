/**
 * Product photos are served by the Laravel API (docs/API_CONTRACT.md: `image`, `thumbnail_url`), so the
 * API's origin must be allowed for next/image. NEXT_PUBLIC_MEDIA_ORIGINS adds more (comma separated), e.g. a CDN
 * or the host in the API's APP_URL when it differs from the one the browser calls.
 */
function apiImagePatterns() {
  const origins = [process.env.NEXT_PUBLIC_API_URL, ...(process.env.NEXT_PUBLIC_MEDIA_ORIGINS ?? "").split(",")]
    .map((o) => o?.trim())
    .filter(Boolean);
  const patterns = [];
  for (const origin of origins) {
    try {
      const url = new URL(origin);
      patterns.push({ protocol: url.protocol.replace(":", ""), hostname: url.hostname, ...(url.port ? { port: url.port } : {}) });
    } catch {
      // ignore a malformed entry
    }
  }
  return patterns;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      ...apiImagePatterns(),
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'via.placeholder.com',
      },
      {
        protocol: 'https',
        hostname: 'placehold.co',
      },
    ],
  },
};

export default nextConfig;
