import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreShell } from "@/components/layout/StoreShell";
import { ErrorState } from "@/components/common/ErrorState";
import { PageBody } from "@/components/common/PageBody";
import { cms } from "@/lib/api/cms";
import { isNotFound, settle } from "@/lib/api/errors";

/** Static pages are cached for a minute, like the other storefront pages. */
export const revalidate = 60; // seconds; must be a literal for Next

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const result = await settle(cms.page(slug));
  if (!result.ok) return { title: "Page not found" };
  const p = result.data;
  return { title: p.meta_title ?? p.title_en, description: p.meta_description ?? undefined };
}

export default async function StaticPageRoute({ params }: Params) {
  const { slug } = await params;
  const result = await settle(cms.page(slug));

  if (!result.ok) {
    if (isNotFound(result.error)) notFound();
    return (
      <StoreShell>
        <ErrorState error={result.error} />
      </StoreShell>
    );
  }

  return (
    <StoreShell>
      <PageBody page={result.data} />
    </StoreShell>
  );
}
