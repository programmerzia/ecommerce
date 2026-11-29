"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ChevronLeft, ChevronRight, LogIn } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ErrorState } from "@/components/common/ErrorState";
import { useToast } from "@/components/common/ToastProvider";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import {
  INBOX_CHANGED_EVENT,
  applyRead,
  applyReadAll,
  inbox,
  inboxBody,
  inboxHref,
  inboxTitle,
  isUnread,
  serializeError,
  type InboxMeta,
  type InboxNotification,
  type SerializedApiError,
} from "@/lib/api";

const PER_PAGE = 15;

export default function AccountNotificationsPage() {
  const { language } = useLocale();
  const { user, isLoading: authLoading, openLoginModal } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const bn = language === "bn";

  const [items, setItems] = useState<InboxNotification[]>([]);
  const [meta, setMeta] = useState<InboxMeta | null>(null);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (authLoading || !user) return;
    const controller = new AbortController();
    setLoading(true);
    inbox
      .list({ page, perPage: PER_PAGE }, controller.signal)
      .then((r) => {
        setItems(r.items);
        setMeta(r.meta);
        setUnread(r.meta.unread_count);
        setError(null);
      })
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [authLoading, user, page, reloadKey]);

  const tell = () => window.dispatchEvent(new Event(INBOX_CHANGED_EVENT));

  const open = async (n: InboxNotification) => {
    if (isUnread(n)) {
      const next = applyRead(items, unread, n.id);
      setItems(next.items);
      setUnread(next.unread);
      try {
        await inbox.markRead(n.id);
      } catch (e) {
        toast.error(e);
      } finally {
        tell();
      }
    }
    const href = inboxHref(n);
    if (href) router.push(href);
  };

  const readAll = async () => {
    try {
      await inbox.markAllRead();
      setItems((list) => applyReadAll(list));
      setUnread(0);
      tell();
    } catch (e) {
      toast.error(e);
    }
  };

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 w-full py-8 flex-1 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h1 className="text-lg font-extrabold flex items-center gap-2">
            <Bell className="w-5 h-5 text-emerald-600" /> {bn ? "নোটিফিকেশন" : "Notifications"}
            {unread > 0 && <span className="text-[11px] font-black bg-rose-600 text-white rounded-full px-2 py-0.5" data-testid="unread-total">{unread}</span>}
          </h1>
          <div className="flex items-center gap-4">
            <Link href="/account" className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
              {bn ? "অ্যাকাউন্ট" : "Account"}
            </Link>
            {unread > 0 && (
              <button type="button" onClick={() => void readAll()} className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline" data-testid="mark-all-read">
                <CheckCheck className="w-4 h-4" /> {bn ? "সব পড়া হয়েছে" : "Mark all read"}
              </button>
            )}
          </div>
        </div>

        {!authLoading && !user ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
            <LogIn className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="font-bold text-sm">{bn ? "নোটিফিকেশন দেখতে সাইন ইন করুন" : "Sign in to see your notifications"}</p>
            <button onClick={openLoginModal} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition">
              {bn ? "সাইন ইন" : "Sign in"}
            </button>
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
            <Bell className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="font-bold text-sm">{bn ? "এখনো কোনো নোটিফিকেশন নেই" : "No notifications yet"}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "অর্ডার ও ডেলিভারির আপডেট এখানে দেখা যাবে।" : "Order and delivery updates will show up here."}</p>
          </div>
        ) : (
          <ul className="space-y-2" data-testid="inbox-list">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => void open(n)}
                  className={`w-full text-left rounded-2xl border p-4 transition hover:border-emerald-400 ${isUnread(n) ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"}`}
                  data-testid="inbox-item"
                >
                  <span className="flex items-start gap-3">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${isUnread(n) ? "bg-emerald-500" : "bg-transparent"}`} aria-label={isUnread(n) ? (bn ? "অপঠিত" : "Unread") : undefined} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={`text-sm ${isUnread(n) ? "font-extrabold" : "font-bold"}`}>{inboxTitle(n, language)}</span>
                        <span className="text-[11px] text-slate-400 shrink-0">{formatDate(n.created_at, language)}</span>
                      </span>
                      <span className="block text-xs text-slate-600 dark:text-slate-400 mt-1">{inboxBody(n, language)}</span>
                      {inboxHref(n) && <span className="block text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">{bn ? "অর্ডার দেখুন →" : "View order →"}</span>}
                    </span>
                  </span>
                </button>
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
      </main>
      <Footer />
    </div>
  );
}
