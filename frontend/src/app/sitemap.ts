import type { MetadataRoute } from "next";
import { fetchSitemapFeed, sitemapUrls } from "@/lib/api/sitemap";

/** Rebuilt at most every ten minutes (the API caches the feed for the same time). When the API is down only the static routes are listed. */
export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapUrls(await fetchSitemapFeed());
}
