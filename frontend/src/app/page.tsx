import { Suspense } from "react";
import { HomeView, type HomeData } from "@/components/commerce/HomeView";
import { HomeSkeleton } from "@/components/commerce/HomeSkeleton";
import { catalog, type CatalogQuery } from "@/lib/api/catalog";
import { cms, normalizeHomeFeed } from "@/lib/api/cms";
import { settle } from "@/lib/api/errors";

/** The home page is cached for a minute (ISR); catalogue reads inside it use the same window. */
export const revalidate = 60; // seconds; must be a literal for Next. Same value as CATALOG_REVALIDATE_SECONDS

const q = (extra: Partial<CatalogQuery>): CatalogQuery => ({ brands: [], attrs: {}, ...extra });

/** Flash-sale shelf: products with at least this discount (the flash-sale module does not exist yet). */
const FLASH_MIN_DISCOUNT = 15;

async function HomeContent() {
  // One read for everything staff manage (banners, sections, featured categories); the rest is catalogue reads.
  const feedResult = await settle(cms.home());
  const feed = feedResult.ok ? normalizeHomeFeed(feedResult.data) : null;
  const needsDefaultShelves = !feed || feed.sections.length === 0;

  const [counts, flash, featured, bestSellers, everything] = await Promise.all([
    settle(catalog.products(q({ perPage: 1 }))),
    settle(catalog.products(q({ onSale: true, sort: "popular", perPage: 100 }))),
    needsDefaultShelves ? settle(catalog.products(q({ perPage: 12 }))) : Promise.resolve(null),
    needsDefaultShelves ? settle(catalog.products(q({ sort: "best_selling", perPage: 6 }))) : Promise.resolve(null),
    settle(catalog.products(q({ sort: "newest", perPage: 24 }))),
  ]);

  const data: HomeData = {
    feed,
    feedError: feedResult.ok ? undefined : feedResult.error,
    categoryCounts: counts.ok ? Object.fromEntries(counts.data.facets.categories.map((c) => [c.slug, c.count])) : {},
    flashDeals: flash.ok ? flash.data.items.filter((p) => p.discount_percent >= FLASH_MIN_DISCOUNT).slice(0, 6) : [],
    fallback: {
      featured: featured?.ok ? featured.data.items : [],
      bestSellers: bestSellers?.ok ? bestSellers.data.items : [],
    },
    everything: everything.ok ? { items: everything.data.items, total: everything.data.meta.total } : { items: [], total: 0 },
    errors: {
      flashDeals: flash.ok ? undefined : flash.error,
      fallback: featured && !featured.ok ? featured.error : bestSellers && !bestSellers.ok ? bestSellers.error : undefined,
      everything: everything.ok ? undefined : everything.error,
    },
  };

  return <HomeView data={data} />;
}

export default function Page() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
