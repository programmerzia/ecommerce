"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, LifeBuoy, Plus } from "lucide-react";
import { AccountShell } from "@/components/account/AccountShell";
import { ErrorState } from "@/components/common/ErrorState";
import { TicketStatusPill } from "@/components/support/TicketThread";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import { pick, serializeError, supportApi, type PaginationMeta, type SerializedApiError, type Ticket } from "@/lib/api";

const PER_PAGE = 15;

export default function AccountSupportPage() {
  const { language } = useLocale();
  const { user } = useAuth();
  const bn = language === "bn";
  const [items, setItems] = useState<Ticket[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setLoading(true);
    supportApi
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
      title={bn ? "সাপোর্ট টিকিট" : "Support Tickets"}
      subtitle={bn ? "আপনার পাঠানো বার্তা ও আমাদের উত্তর।" : "Your messages to us and our replies."}
      icon={<LifeBuoy className="w-5 h-5 text-emerald-600" />}
      signInPrompt={bn ? "টিকিট দেখতে সাইন ইন করুন" : "Sign in to see your tickets"}
      action={
        <Link href="/contact" className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition" data-testid="new-ticket">
          <Plus className="w-4 h-4" /> {bn ? "নতুন টিকিট" : "New ticket"}
        </Link>
      }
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
          <LifeBuoy className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="font-bold text-sm">{bn ? "এখনো কোনো টিকিট নেই" : "No tickets yet"}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "সাহায্য লাগলে নতুন টিকিট খুলুন।" : "Open a ticket whenever you need help."}</p>
        </div>
      ) : (
        <ul className="space-y-2" data-testid="ticket-list">
          {items.map((t) => (
            <li key={t.id}>
              <Link href={`/account/support/${t.id}`} className="block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 p-4 transition text-xs space-y-1" data-testid="ticket-row">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-mono font-black text-emerald-700 dark:text-emerald-400">{t.ticket_number}</span>
                  <TicketStatusPill status={t.status} />
                </span>
                <span className="block font-extrabold text-sm text-slate-900 dark:text-white">{t.subject}</span>
                <span className="block text-slate-500 dark:text-slate-400">
                  {pick(t.category, language)} · {bn ? "সর্বশেষ বার্তা" : "Last message"} {formatDate(t.last_message_at, language)}
                  {t.order && ` · #${t.order.order_number}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>{bn ? `পাতা ${meta.current_page} / ${meta.last_page}` : `Page ${meta.current_page} of ${meta.last_page}`}</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">
              <ChevronLeft className="w-3.5 h-3.5" /> {bn ? "আগের" : "Previous"}
            </button>
            <button onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))} disabled={page >= meta.last_page || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">
              {bn ? "পরের" : "Next"} <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </AccountShell>
  );
}
