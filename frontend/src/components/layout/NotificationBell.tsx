"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useUnreadCount } from "@/lib/use-unread-count";
import { INBOX_CHANGED_EVENT, applyRead, applyReadAll, badgeText, inbox, inboxBody, inboxHref, inboxTitle, isUnread, type InboxNotification } from "@/lib/api/notifications";
import { formatDate } from "@/lib/formatters";

/** The header bell for a signed-in customer: unread badge, the latest few messages, mark all read. */
export function NotificationBell() {
  const { language } = useLocale();
  const router = useRouter();
  const bn = language === "bn";
  const [unread, setUnread] = useUnreadCount(true);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InboxNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    inbox
      .list({ perPage: 5 })
      .then((r) => {
        if (cancelled) return;
        setItems(r.items);
        setUnread(r.meta.unread_count);
        setFailed(false);
      })
      .catch(() => !cancelled && setFailed(true));
    const outside = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", outside);
    return () => {
      cancelled = true;
      document.removeEventListener("mousedown", outside);
    };
  }, [open, setUnread]);

  const openItem = (n: InboxNotification) => {
    setOpen(false);
    if (isUnread(n)) {
      const next = applyRead(items ?? [], unread, n.id);
      setItems(next.items);
      setUnread(next.unread);
      void inbox.markRead(n.id).finally(() => window.dispatchEvent(new Event(INBOX_CHANGED_EVENT)));
    }
    router.push(inboxHref(n) ?? "/account/notifications");
  };

  const readAll = async () => {
    try {
      await inbox.markAllRead();
      setItems((list) => (list ? applyReadAll(list) : list));
      setUnread(0);
      window.dispatchEvent(new Event(INBOX_CHANGED_EVENT));
    } catch {
      // the badge stays as it was; the next poll shows the truth
    }
  };

  const badge = badgeText(unread);
  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        aria-label={bn ? `নোটিফিকেশন${badge ? `, ${badge}টি অপঠিত` : ""}` : `Notifications${badge ? `, ${badge} unread` : ""}`}
        aria-expanded={open}
        data-testid="notification-bell"
      >
        <Bell className="w-5 h-5" />
        {badge && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center" data-testid="notification-badge">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute -right-28 sm:right-0 top-full mt-2 w-80 max-w-[calc(100vw-1.5rem)] bg-white dark:bg-slate-900 rounded-2xl shadow-floating border border-slate-200 dark:border-slate-800 overflow-hidden z-50 animate-in fade-in duration-150">
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-900 dark:text-white">{bn ? "নোটিফিকেশন" : "Notifications"}</span>
            {unread > 0 && (
              <button type="button" onClick={() => void readAll()} className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
                <CheckCheck className="w-3.5 h-3.5" /> {bn ? "সব পড়া হয়েছে" : "Mark all read"}
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {failed && <p className="p-4 text-xs text-slate-500">{bn ? "নোটিফিকেশন লোড করা যায়নি।" : "Could not load notifications."}</p>}
            {!failed && !items && <div className="m-3 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />}
            {!failed && items?.length === 0 && <p className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">{bn ? "কোনো নোটিফিকেশন নেই।" : "You have no notifications yet."}</p>}
            {items?.map((n) => (
              <button key={n.id} type="button" onClick={() => openItem(n)} className={`w-full text-left px-4 py-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 ${isUnread(n) ? "bg-emerald-50/60 dark:bg-emerald-950/20" : ""}`}>
                <span className="flex items-start gap-2">
                  {isUnread(n) && <span className="mt-1 w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-label={bn ? "অপঠিত" : "Unread"} />}
                  <span className="min-w-0">
                    <span className="block font-bold text-slate-900 dark:text-white">{inboxTitle(n, language)}</span>
                    <span className="block text-slate-600 dark:text-slate-400 line-clamp-2">{inboxBody(n, language)}</span>
                    <span className="block text-[10px] text-slate-400 mt-0.5">{formatDate(n.created_at, language)}</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
          <Link href="/account/notifications" onClick={() => setOpen(false)} className="block p-2.5 text-center text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 bg-slate-50/50 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800">
            {bn ? "সব নোটিফিকেশন দেখুন" : "See all notifications"}
          </Link>
        </div>
      )}
    </div>
  );
}
