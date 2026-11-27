/**
 * Product photos are served by the Laravel API (docs/API_CONTRACT.md: `image`, `thumbnail_url`), and the URL
 * the API writes comes from ITS `MEDIA_URL`, or else its `APP_URL` + /storage/media. next/image only loads hosts
 * on an allow-list, so that origin must be on it: the API origin from NEXT_PUBLIC_API_URL is added automatically,
 * and NEXT_PUBLIC_MEDIA_ORIGINS (comma separated) adds the rest, e.g. a CDN, or an APP_URL on another port.
 * A host or port that is missing shows as a broken photo (the optimizer answers 400/404).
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
    // Development only: photos load straight from wherever the API says, so running the API on another port or
    // behind another APP_URL cannot hide them. Production builds keep the optimizer and the strict allow-list below.
    unoptimized: process.env.NODE_ENV !== "production",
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
