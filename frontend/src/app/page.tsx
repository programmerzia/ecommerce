import { Suspense } from "react";
import { HomeView, type HomeData } from "@/components/commerce/HomeView";
import { HomeSkeleton } from "@/components/commerce/HomeSkeleton";
import { catalog, type CatalogQuery } from "@/lib/api/catalog";
import { settle } from "@/lib/api/errors";

/** The home page is cached for a minute (ISR); catalogue reads inside it use the same window. */
export const revalidate = 60; // seconds; must be a literal for Next. Same value as CATALOG_REVALIDATE_SECONDS

const q = (extra: Partial<CatalogQuery>): CatalogQuery => ({ brands: [], attrs: {}, ...extra });

/**
 * Editorial blocks: the titles are fixed copy (a CMS later) and each shows one category's best
 * products. The slugs are the demo catalogue's; a category that does not exist simply shows no block.
 */
const BENTO = [
  { titleEn: "Flagship Tech & Audio Deals", titleBn: "ফ্ল্যাগশিপ টেক ও অডিও ডিল", categorySlug: "smartphones-tablets" },
  { titleEn: "Festive Fashion & Jamdani", titleBn: "উৎসবের ফ্যাশন ও জামদানি", categorySlug: "womens-fashion" },
  { titleEn: "Work, Gaming & Smart Home", titleBn: "ওয়ার্ক, গেমিং ও স্মার্ট হোম", categorySlug: "computers-gaming" },
];

/** Flash-sale shelf: products with at least this discount (the flash-sale module does not exist yet). */
const FLASH_MIN_DISCOUNT = 15;

async function HomeContent() {
  const [categories, counts, flash, featured, bestSellers, everything, ...bento] = await Promise.all([
    settle(catalog.categories()),
    settle(catalog.products(q({ perPage: 1 }))),
    settle(catalog.products(q({ onSale: true, sort: "popular", perPage: 24 }))),
    settle(catalog.products(q({ perPage: 12 }))),
    settle(catalog.products(q({ sort: "best_selling", perPage: 6 }))),
    settle(catalog.products(q({ sort: "newest", perPage: 24 }))),
    ...BENTO.map((b) => settle(catalog.products(q({ category: b.categorySlug, perPage: 4 })))),
  ]);

  const topCategories = categories.ok ? categories.data : [];
  const data: HomeData = {
    categories: topCategories,
    categoryCounts: counts.ok ? Object.fromEntries(counts.data.facets.categories.map((c) => [c.slug, c.count])) : {},
    flashDeals: flash.ok ? flash.data.items.filter((p) => p.discount_percent >= FLASH_MIN_DISCOUNT).slice(0, 6) : [],
    bento: BENTO.map((b, i) => {
      const result = bento[i];
      return { ...b, items: result.ok ? result.data.items : [] };
    }),
    featured: featured.ok ? featured.data.items : [],
    bestSellers: bestSellers.ok ? bestSellers.data.items : [],
    everything: everything.ok ? { items: everything.data.items, total: everything.data.meta.total } : { items: [], total: 0 },
    errors: {
      flashDeals: flash.ok ? undefined : flash.error,
      featured: featured.ok ? undefined : featured.error,
      bestSellers: bestSellers.ok ? undefined : bestSellers.error,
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
