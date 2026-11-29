/**
 * The public sitemap feed (GET /sitemap, docs/API_CONTRACT.md §5.43) and its mapping to Next's `sitemap.ts` entries.
 * Used by app/sitemap.ts, so it runs on the server; when the API is down the sitemap falls back to the static routes.
 */

import { API_SERVER_BASE_URL } from "./client";

export interface SitemapFeed {
  products: SitemapEntry[];
  categories: SitemapEntry[];
  brands: SitemapEntry[];
  pages: SitemapEntry[];
  generated_at?: string;
}

/** The feed lists slugs; `updated_at` is optional. A plain string is accepted too. */
export type SitemapEntry = string | { slug: string; updated_at?: string | null };

export interface SitemapUrl {
  url: string;
  lastModified?: string;
  changeFrequency?: "daily" | "weekly" | "monthly";
  priority?: number;
}

/** Public routes that exist without the API. */
export const STATIC_ROUTES: { path: string; changeFrequency: SitemapUrl["changeFrequency"]; priority: number }[] = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/products", changeFrequency: "daily", priority: 0.9 },
  { path: "/offers", changeFrequency: "daily", priority: 0.7 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.4 },
  { path: "/track-order", changeFrequency: "monthly", priority: 0.3 },
];

/** The site's public origin, no trailing slash. */
export function siteOrigin(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");
}

const slugOf = (entry: SitemapEntry): string => (typeof entry === "string" ? entry : entry.slug);
const modifiedOf = (entry: SitemapEntry): string | undefined => (typeof entry === "string" ? undefined : (entry.updated_at ?? undefined));

/**
 * Feed -> URL list. Slugs are encoded, blanks and duplicates dropped. Category and brand pages are the product list filtered
 * by that category or brand (`/products?category=slug`), because the storefront has no standalone page for them.
 */
export function sitemapUrls(feed: Partial<SitemapFeed> | null, origin: string = siteOrigin()): SitemapUrl[] {
  const urls: SitemapUrl[] = STATIC_ROUTES.map((r) => ({ url: `${origin}${r.path === "/" ? "" : r.path}` || origin, changeFrequency: r.changeFrequency, priority: r.priority }));
  if (!feed) return urls;
  const seen = new Set(urls.map((u) => u.url));
  const add = (path: string, entry: SitemapEntry, changeFrequency: SitemapUrl["changeFrequency"], priority: number) => {
    const slug = slugOf(entry).trim();
    if (!slug) return;
    const url = `${origin}${path.replace("{slug}", encodeURIComponent(slug))}`;
    if (seen.has(url)) return;
    seen.add(url);
    const lastModified = modifiedOf(entry);
    urls.push({ url, ...(lastModified ? { lastModified } : {}), changeFrequency, priority });
  };
  for (const e of feed.products ?? []) add("/products/{slug}", e, "weekly", 0.8);
  for (const e of feed.categories ?? []) add("/products?category={slug}", e, "weekly", 0.6);
  for (const e of feed.brands ?? []) add("/products?brand={slug}", e, "weekly", 0.5);
  for (const e of feed.pages ?? []) add("/pages/{slug}", e, "monthly", 0.4);
  return urls;
}

/** Reads the feed with a short revalidation; null when the API is down or answers something unexpected. */
export async function fetchSitemapFeed(): Promise<SitemapFeed | null> {
  try {
    const response = await fetch(`${API_SERVER_BASE_URL}/sitemap`, { headers: { Accept: "application/json" }, next: { revalidate: 600 } });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload?.success && payload.data ? (payload.data as SitemapFeed) : null;
  } catch {
    return null;
  }
}
