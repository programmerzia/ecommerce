import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreShell } from "@/components/layout/StoreShell";
import { ErrorState } from "@/components/common/ErrorState";
import { ProductView } from "@/components/commerce/ProductView";
import { catalog, productSeo } from "@/lib/api/catalog";
import { isNotFound, settle } from "@/lib/api/errors";

/** Product pages are cached for a minute; the client refetches price and availability on mount. */
export const revalidate = 60; // seconds; must be a literal for Next. Same value as CATALOG_REVALIDATE_SECONDS

/**
 * No loading.tsx here on purpose: a loading boundary makes Next send the page shell (status 200) before this
 * component runs, so an unknown slug could never answer a real 404. The product read is cached, so the wait is short.
 */
type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const result = await settle(catalog.product(slug));
  if (!result.ok) return { title: "Product not found" };
  // The language lives in the browser (localStorage), so the server renders the English text; the SEO fields fall back to the product's own text.
  const { title, description } = productSeo(result.data);
  const image = result.data.images?.[0]?.url;
  return {
    title,
    description,
    alternates: { canonical: `/products/${slug}` },
    openGraph: { title, description, type: "website", ...(image ? { images: [image] } : {}) },
  };
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const result = await settle(catalog.product(slug));

  if (!result.ok) {
    if (isNotFound(result.error)) notFound();
    return (
      <StoreShell>
        <ErrorState error={result.error} />
      </StoreShell>
    );
  }

  const detail = result.data;

  // Related products: other products of the same primary category (the list endpoint; there is no "related" endpoint yet)
  const related = detail.category
    ? await settle(catalog.products({ category: detail.category.slug, brands: [], attrs: {}, perPage: 5 }))
    : null;

  return <ProductView detail={detail} related={related?.ok ? related.data.items : []} />;
}
