import { StoreShell } from "@/components/layout/StoreShell";
import { ProductGridSkeleton } from "@/components/commerce/ProductGridSkeleton";

const bar = "bg-slate-200 dark:bg-slate-800 rounded animate-pulse";

/** Home page loading state: the shell with placeholder sections. */
export function HomeSkeleton() {
  return (
    <StoreShell mainClassName="store-container flex-1" mobileNav>
      <div aria-busy="true" aria-label="Loading">
        <div className={`${bar} h-64 w-full rounded-3xl mt-4`} />
        <div className="my-10 space-y-4">
          <div className={`${bar} h-7 w-56`} />
          <ProductGridSkeleton count={6} />
        </div>
        <div className="my-10 space-y-4">
          <div className={`${bar} h-7 w-56`} />
          <ProductGridSkeleton count={6} />
        </div>
      </div>
    </StoreShell>
  );
}
