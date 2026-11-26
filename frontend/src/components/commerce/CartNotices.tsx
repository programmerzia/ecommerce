"use client";

import React from "react";
import { AlertTriangle, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import { lineNoticeText, lineNotices, removedNoticeText, type ApiCartItem } from "@/lib/api";

/** Items the API dropped from the cart because they can no longer be bought. Shown once, until dismissed. */
export function RemovedItemsNotice() {
  const { removedNotices, dismissRemovedNotices } = useCart();
  const { language } = useLocale();
  if (removedNotices.length === 0) return null;

  return (
    <div role="status" className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 text-xs px-3.5 py-2.5 rounded-xl font-medium">
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
      <ul className="flex-1 space-y-1">
        {removedNotices.map((n, i) => (
          <li key={`${n.variant_id}-${i}`}>{removedNoticeText(n, language)}</li>
        ))}
      </ul>
      <button type="button" onClick={dismissRemovedNotices} aria-label="Dismiss" className="opacity-70 hover:opacity-100 shrink-0">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/** Sold-out, quantity-adjusted and price-changed flags of one line, as the API set them. */
export function LineNotices({ item }: { item: ApiCartItem }) {
  const { language } = useLocale();
  const notices = lineNotices(item);
  if (notices.length === 0) return null;

  return (
    <ul className="space-y-0.5 mt-1">
      {notices.map((n) => (
        <li key={n.kind} className={`text-[11px] font-semibold ${n.kind === "sold_out" ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
          {lineNoticeText(n, language)}
        </li>
      ))}
    </ul>
  );
}
