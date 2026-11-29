"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { AccountShell } from "@/components/account/AccountShell";
import { ErrorState } from "@/components/common/ErrorState";
import { ReturnStatusPill } from "@/components/orders/ReturnStatusPill";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import { formatMoney, returnsApi, serializeError, type PaginationMeta, type ReturnRequest, type SerializedApiError } from "@/lib/api";

const PER_PAGE = 10;

export default function AccountReturnsPage() {
  const { language } = useLocale();
  const { user } = useAuth();
  const bn = language === "bn";
  const [items, setItems] = useState<ReturnRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setLoading(true);
    returnsApi
      .list(page, PER_PAGE, controller.signal)
      .then((r) => {
        setItems(r.items);
        setMeta(r.meta);
        setError(null);
      })
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [user, page, reloadKey]);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return (
    <AccountShell
      title={bn ? "আমার রিটার্ন" : "My Returns"}
      subtitle={bn ? "রিটার্নের অনুরোধ ও রিফান্ডের অবস্থা।" : "Your return requests and where each refund stands."}
      icon={<Undo2 className="w-5 h-5 text-emerald-600" />}
      signInPrompt={bn ? "রিটার্ন দেখতে সাইন ইন করুন" : "Sign in to see your returns"}
    >
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
          <Undo2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="font-bold text-sm">{bn ? "এখনো কোনো রিটার্ন নেই" : "No returns yet"}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "ডেলিভারি হওয়া অর্ডার থেকে রিটার্নের অনুরোধ করতে পারবেন।" : "You can request a return from a delivered order."}</p>
          <Link href="/account/orders" className="inline-block text-xs font-bold text-emerald-600 dark:text-emerald-400 underline">{bn ? "অর্ডার দেখুন" : "See your orders"}</Link>
        </div>
      ) : (
        <>
          <ul className="space-y-2" data-testid="return-list">
            {items.map((r) => (
              <li key={r.id}>
                <Link href={`/account/returns/${r.id}`} className="block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 p-4 transition text-xs space-y-1" data-testid="return-row">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-mono font-black text-emerald-700 dark:text-emerald-400">{r.return_number}</span>
                    <ReturnStatusPill status={r.status} />
                  </span>
                  <span className="block text-slate-600 dark:text-slate-300">
                    {bn ? "অর্ডার" : "Order"} <span className="font-mono">#{r.order.order_number}</span> · {r.items.length} {bn ? "পণ্য" : r.items.length === 1 ? "item" : "items"}
                  </span>
                  <span className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span>{formatDate(r.created_at, language)}</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{formatMoney(r.refund_total, language)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {meta && meta.last_page > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{bn ? `পৃষ্ঠা ${meta.current_page} / ${meta.last_page}` : `Page ${meta.current_page} of ${meta.last_page}`}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Previous page" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
                <button type="button" onClick={() => setPage(page + 1)} disabled={page >= meta.last_page} aria-label="Next page" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </>
      )}
    </AccountShell>
  );
}
