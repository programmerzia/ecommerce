import { Suspense } from "react";
import { StoreShell } from "@/components/layout/StoreShell";
import { notFound } from "next/navigation";
import { CatalogResults } from "@/components/commerce/CatalogResults";
import { CatalogSkeleton } from "@/components/commerce/CatalogSkeleton";
import { catalog, parseCatalogQuery, toSearchString } from "@/lib/api/catalog";
import { isNotFound, settle } from "@/lib/api/errors";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Listing, category and search results. The URL is the state: `?category=&brand=&min_price=&max_price=&attr[color]=&sort=&q=&page=`
 * use the API's own names. The page is rendered per request, but every API read goes through Next's
 * data cache (60 s), so identical queries are served from cache.
 */
export default async function CatalogPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const query = parseCatalogQuery(await searchParams);

  // An unknown or hidden category is a 404 page, not an empty grid
  let currentCategory: { slug: string; name_en: string; name_bn: string } | null = null;
  if (query.category) {
    const category = await settle(catalog.category(query.category));
    if (category.ok) currentCategory = category.data;
    else if (isNotFound(category.error)) notFound();
  }

  return (
    <StoreShell>
      {/* Keyed by the query: a new filter shows the skeleton while the next page streams in */}
      <Suspense key={toSearchString(query)} fallback={<CatalogSkeleton />}>
        <CatalogResults query={query} currentCategory={currentCategory} />
      </Suspense>
    </StoreShell>
  );
}
