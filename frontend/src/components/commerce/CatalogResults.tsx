import { ErrorState } from "@/components/common/ErrorState";
import { CatalogView } from "@/components/commerce/CatalogView";
import { catalog, type CatalogQuery } from "@/lib/api/catalog";
import { settle } from "@/lib/api/errors";

/** Server Component: fetches one result page (cached 60 s by Next) and hands it to the client view. */
export async function CatalogResults({
  query,
  currentCategory,
}: {
  query: CatalogQuery;
  currentCategory: { slug: string; name_en: string; name_bn: string } | null;
}) {
  const result = await settle(catalog.products(query));
  if (!result.ok) return <ErrorState error={result.error} />;
  return <CatalogView query={query} list={result.data} currentCategory={currentCategory} />;
}
