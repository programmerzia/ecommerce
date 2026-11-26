import { ProductGridSkeleton } from "@/components/commerce/ProductGridSkeleton";

const bar = "bg-slate-200 dark:bg-slate-800 rounded animate-pulse";

/** The listing's loading state: title, sidebar and a grid of card placeholders. */
export function CatalogSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading catalogue">
      <div className="mb-6 space-y-2">
        <div className={`${bar} h-7 w-64`} />
        <div className={`${bar} h-3 w-48`} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <aside className="hidden lg:block bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 h-fit space-y-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <div className={`${bar} h-3 w-24`} />
              {[0, 1, 2, 3].map((j) => (
                <div key={j} className={`${bar} h-6 w-full`} />
              ))}
            </div>
          ))}
        </aside>
        <div className="lg:col-span-3">
          <ProductGridSkeleton count={8} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4" />
        </div>
      </div>
    </div>
  );
}
