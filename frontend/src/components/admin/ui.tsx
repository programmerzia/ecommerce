"use client";

/**
 * Small pieces the newer admin screens share (content, staff, customers, settings, blocklist), written with the
 * same classes the coupons and orders screens use so they look alike.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { serializeError, type PaginationMeta, type Paginated, type SerializedApiError } from "@/lib/api";
import { tr, useAdminLanguage, type Bi } from "./i18n";

export const inputClass =
  "w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 disabled:opacity-50";
export const labelClass = "block text-slate-700 dark:text-slate-300 font-bold mb-1";
export const filterInputClass =
  "px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500";
export const cardClass = "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-subtle transition-colors";
export const primaryButton =
  "inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95 disabled:opacity-60";
export const ghostButton = "px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold text-xs";
export const smallButton =
  "px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50";

export function FieldError({ message }: { message?: string }) {
  return message ? (
    <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1" role="alert">
      {message}
    </p>
  ) : null;
}

/** `eyebrow`, `title` and `subtitle` are plain strings or `{ en, bn }` labels (the active admin language picks one). */
export function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow: Bi; title: Bi; subtitle: Bi; action?: React.ReactNode }) {
  const language = useAdminLanguage();
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">{tr(eyebrow, language)}</span>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">{tr(title, language)}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">{tr(subtitle, language)}</p>
      </div>
      {action}
    </div>
  );
}

export function NoPermission({ what }: { what: string }) {
  const bn = useAdminLanguage() === "bn";
  return <p className="text-sm text-slate-500 dark:text-slate-400 max-w-7xl mx-auto">{bn ? "এটি করার অনুমতি আপনার নেই।" : `You do not have permission to ${what}.`}</p>;
}

export function FlashBar({ message }: { message: string | null }) {
  return message ? (
    <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-2" role="status">
      <Check className="w-4 h-4" />
      <span>{message}</span>
    </div>
  ) : null;
}

/** A transient confirmation line: `flash("Saved")` shows it for a couple of seconds. */
export function useFlash(): [string | null, (message: string) => void] {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const flash = useCallback((text: string) => {
    setMessage(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 3000);
  }, []);
  return [message, flash];
}

export function Modal({ title, subtitle, onClose, children, wide = false }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl ${wide ? "max-w-3xl" : "max-w-xl"} w-full p-6 space-y-4 my-4`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  busy,
  danger = true,
  onConfirm,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  busy: boolean;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const bn = useAdminLanguage() === "bn";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
        <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{title}</h3>
        <div className="text-slate-600 dark:text-slate-300 space-y-2">{children}</div>
        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>
            {bn ? "বাতিল" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-5 py-2.5 text-white font-bold rounded-xl disabled:opacity-60 ${danger ? "bg-red-600 hover:bg-red-500" : "bg-emerald-600 hover:bg-emerald-500"}`}
          >
            {busy ? (bn ? "চলছে..." : "Working...") : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Pager({ meta, loading, onPage }: { meta: PaginationMeta | null; loading: boolean; onPage: (page: number) => void }) {
  const bn = useAdminLanguage() === "bn";
  if (!meta || meta.last_page <= 1) return null;
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
      <span>
        {bn ? `পৃষ্ঠা ${meta.current_page} / ${meta.last_page} • মোট ${meta.total}` : `Page ${meta.current_page} of ${meta.last_page} • ${meta.total} in total`}
      </span>
      <div className="flex gap-2">
        <button onClick={() => onPage(meta.current_page - 1)} disabled={meta.current_page <= 1 || loading} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40" aria-label="Previous page">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button onClick={() => onPage(meta.current_page + 1)} disabled={meta.current_page >= meta.last_page || loading} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40" aria-label="Next page">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/** A debounced copy of a value, for search boxes. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

/** What `usePagedList` hands the fetcher besides the page: the current sort ("name" / "-name" / "") and the filter map. */
export interface PagedQuery {
  sort: string;
  filters: Record<string, string>;
}

export interface PagedListOptions {
  initialSort?: string;
  initialFilters?: Record<string, string>;
}

/**
 * A server-paginated list that reloads when `deps` change or `reload()` is called. The page resets to 1 when `resetKey` changes.
 * The failure is kept as a serialised error for `<ErrorState>`; there is no optimistic state.
 *
 * Sort and filters (optional, for DataTable and FilterBar): the hook keeps `sort` and `filters`, passes them to the fetcher as its
 * third argument ({ sort, filters }), and goes back to page 1 whenever either changes. Existing callers that ignore the third
 * argument and the extra return fields are unaffected.
 *   const list = usePagedList((page, signal, { sort, filters }) => api(page, sort, filters, signal), "", true, { initialSort: "-created_at" });
 *   <FilterBar values={list.filters} onChange={list.setFilters} .../> <DataTable sort={list.sort} onSortChange={list.setSort} .../>
 */
export function usePagedList<T>(
  fetcher: (page: number, signal: AbortSignal, query: PagedQuery) => Promise<Paginated<T>>,
  resetKey: string,
  enabled = true,
  options: PagedListOptions = {},
) {
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [sort, setSort] = useState(options.initialSort ?? "");
  const [filters, setFilters] = useState<Record<string, string>>(options.initialFilters ?? {});
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const queryKey = JSON.stringify([resetKey, sort, filters]);
  const lastReset = useRef(queryKey);
  useEffect(() => {
    if (lastReset.current !== queryKey) {
      lastReset.current = queryKey;
      setPage(1);
    }
  }, [queryKey]);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setLoading(true);
    fetchRef
      .current(page, controller.signal, { sort, filters })
      .then((result) => {
        if (controller.signal.aborted) return;
        setItems(result.items);
        setMeta(result.meta);
        setError(null);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(serializeError(e));
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
    // `sort` and `filters` are inside queryKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, page, reloadKey, enabled]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const setFilter = useCallback((key: string, value: string) => setFilters((f) => ({ ...f, [key]: value })), []);
  const clearFilters = useCallback(() => setFilters({}), []);
  return { items, setItems, meta, loading, error, page, setPage, reload, sort, setSort, filters, setFilters, setFilter, clearFilters };
}

/** A clickable column title for a hand-built table (DataTable has its own): shows the direction and calls `onSort` with the next sort. */
export function SortHeader({ label, sortKey, sort, onSort }: { label: string; sortKey: string; sort: string; onSort: (next: string) => void }) {
  const direction = sort === sortKey ? "▲" : sort === `-${sortKey}` ? "▼" : "↕";
  const next = sort === sortKey ? `-${sortKey}` : sort === `-${sortKey}` ? "" : sortKey;
  return (
    <button type="button" onClick={() => onSort(next)} className="inline-flex items-center gap-1 uppercase tracking-wider font-bold hover:text-slate-900 dark:hover:text-white" data-sort-key={sortKey}>
      {label} <span aria-hidden="true" className="text-[9px]">{direction}</span>
    </button>
  );
}
