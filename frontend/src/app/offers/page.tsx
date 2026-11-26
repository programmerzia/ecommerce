import { Suspense } from "react";
import { OffersView } from "@/components/commerce/OffersView";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductGridSkeleton } from "@/components/commerce/ProductGridSkeleton";
import { catalog } from "@/lib/api/catalog";
import { settle } from "@/lib/api/errors";

export const revalidate = 60; // seconds; must be a literal for Next. Same value as CATALOG_REVALIDATE_SECONDS

/** Most products we list on the offers page (the API caps a page at 100). */
const OFFERS_LIMIT = 100;

async function Offers() {
  const result = await settle(catalog.products({ onSale: true, sort: "popular", brands: [], attrs: {}, perPage: OFFERS_LIMIT }));
  return <OffersView products={result.ok ? result.data.items : []} error={result.ok ? undefined : result.error} />;
}

export default function SpecialOffersPage() {
  return (
    <Suspense
      fallback={
        <StoreShell mainClassName="w-full px-4 sm:px-6 lg:px-8 py-6 flex-1 space-y-6" mobileNav>
          <ProductGridSkeleton count={12} />
        </StoreShell>
      }
    >
      <Offers />
    </Suspense>
  );
}
