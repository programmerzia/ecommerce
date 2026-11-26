import { StoreShell } from "@/components/layout/StoreShell";

const bar = "bg-slate-200 dark:bg-slate-800 rounded animate-pulse";

export default function ProductLoading() {
  return (
    <StoreShell>
      <div aria-busy="true" aria-label="Loading product">
        <div className={`${bar} h-3 w-64 mb-6`} />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-subtle mb-10">
          <div className="lg:col-span-5 space-y-4">
            <div className={`${bar} aspect-square w-full rounded-2xl`} />
            <div className="flex gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`${bar} w-16 h-16 rounded-xl`} />
              ))}
            </div>
          </div>
          <div className="lg:col-span-7 space-y-5">
            <div className={`${bar} h-5 w-28 rounded-full`} />
            <div className={`${bar} h-8 w-3/4`} />
            <div className={`${bar} h-4 w-48`} />
            <div className={`${bar} h-20 w-full rounded-2xl`} />
            <div className="flex gap-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`${bar} h-9 w-24 rounded-xl`} />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className={`${bar} h-12 rounded-xl`} />
              <div className={`${bar} h-12 rounded-xl`} />
            </div>
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
