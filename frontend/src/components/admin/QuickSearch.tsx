"use client";

/**
 * QuickSearch: the command-style search in the admin top bar (press "/" or Ctrl+K).
 * - Typing a page name ("coupons", "অর্ডার") lists matching pages the staff member may open.
 * - Typing an order number ("ORD-..." or "#ORD-...") offers "Open order ..." which looks it up and goes to /admin/orders/<id>.
 * Pages come from `items` (the already permission-filtered nav items); the order lookup uses GET /admin/orders?q= (permission orders.view).
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { adminOrders, normalizeOrderNumber } from "@/lib/api";
import { useToast } from "@/components/common/ToastProvider";
import type { NavItem } from "./nav";

const ORDER_NUMBER = /^#?\s*[A-Za-z]{2,5}-[A-Za-z0-9]{4,}$/;

export function QuickSearch({ items, language, canViewOrders }: { items: NavItem[]; language: "en" | "bn"; canViewOrders: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const bn = language === "bn";
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(input|textarea|select)$/i.test((e.target as HTMLElement)?.tagName ?? "");
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const query = text.trim();
  const isOrder = canViewOrders && ORDER_NUMBER.test(query);
  const pages = useMemo(() => {
    const q = query.toLowerCase();
    if (!q) return [];
    return items.filter((i) => i.label.toLowerCase().includes(q) || i.labelBn.includes(query)).slice(0, 6);
  }, [items, query]);

  type Result = { key: string; label: string; hint: string; run: () => void };
  const openOrder = async () => {
    setBusy(true);
    try {
      const number = normalizeOrderNumber(query);
      const found = await adminOrders.list({ q: number, perPage: 5 });
      const match = found.items.find((o) => o.order_number.toUpperCase() === number) ?? found.items[0];
      if (!match) {
        toast.error(new Error(bn ? "এই নম্বরে কোনো অর্ডার পাওয়া যায়নি।" : `No order found for ${number}.`));
        return;
      }
      go(`/admin/orders/${match.id}`);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  const go = (href: string) => {
    setOpen(false);
    setText("");
    input.current?.blur();
    router.push(href);
  };

  const results: Result[] = [
    ...(isOrder ? [{ key: "order", label: `${bn ? "অর্ডার খুলুন" : "Open order"} ${normalizeOrderNumber(query)}`, hint: bn ? "অর্ডার" : "Order", run: openOrder }] : []),
    ...pages.map((p) => ({ key: p.href, label: bn ? p.labelBn : p.label, hint: p.href, run: () => go(p.href) })),
  ];

  return (
    <div ref={box} className="relative hidden sm:block">
      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      <input
        ref={input}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            input.current?.blur();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(results.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            results[active].run();
          }
        }}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="admin-quick-search"
        aria-label={bn ? "দ্রুত খুঁজুন" : "Quick search"}
        placeholder={bn ? "অর্ডার নম্বর বা পেজ..." : "Order # or page..."}
        className="w-56 lg:w-72 pl-8 pr-10 py-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
      />
      <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400 border border-slate-300 dark:border-slate-700 rounded px-1 pointer-events-none">/</kbd>

      {open && query && (
        <ul id="admin-quick-search" role="listbox" className="absolute left-0 right-0 mt-1.5 z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-floating overflow-hidden text-xs">
          {results.length === 0 && <li className="px-3 py-2.5 text-slate-500 dark:text-slate-400">{bn ? "কিছু পাওয়া যায়নি" : "Nothing matches"}</li>}
          {results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === active}>
              <button type="button" disabled={busy} onMouseEnter={() => setActive(i)} onClick={r.run} className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left ${i === active ? "bg-emerald-50 dark:bg-emerald-950/40" : ""}`}>
                <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{busy && r.key === "order" ? (bn ? "খোঁজা হচ্ছে..." : "Looking up...") : r.label}</span>
                {i === active ? <CornerDownLeft className="w-3 h-3 text-slate-400" /> : <span className="text-[10px] font-mono text-slate-400 truncate">{r.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
