import React from "react";

const bar = "bg-slate-200 dark:bg-slate-800 rounded animate-pulse";

/** Placeholder for a product card, same footprint as <ProductCard>. */
export function ProductCardSkeleton() {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800/80 overflow-hidden shadow-subtle">
      <div className={`${bar} aspect-square rounded-none`} />
      <div className="p-3.5 space-y-2.5">
        <div className={`${bar} h-3 w-1/2`} />
        <div className={`${bar} h-4 w-full`} />
        <div className={`${bar} h-4 w-2/3`} />
        <div className={`${bar} h-5 w-1/3 mt-3`} />
        <div className={`${bar} h-9 w-full rounded-xl`} />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 6, className = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4" }: { count?: number; className?: string }) {
  return (
    <div className={className} aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
