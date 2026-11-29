import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/api/sitemap";

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/checkout", "/api"] }],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
