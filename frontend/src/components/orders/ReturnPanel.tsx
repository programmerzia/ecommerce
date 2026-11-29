"use client";

import React, { useState } from "react";
import { Undo2 } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { ReturnRequestDialog, type ReturnActor } from "@/components/orders/ReturnRequestDialog";
import { canRequestReturn, type OrderDetail } from "@/lib/api";
import { formatDate } from "@/lib/formatters";

/**
 * The "Return items" strip of an order: shown only while `return_eligible_until` is in the future and some line still has
 * `returnable_quantity > 0`. The deadline comes from the server; nothing here computes dates from the window setting.
 */
export function ReturnPanel({ order, actor, onChanged }: { order: OrderDetail; actor: ReturnActor; onChanged?: () => void }) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [open, setOpen] = useState(false);
  // The order is re-read when the dialog closes, not while it still shows the confirmation.
  const [changed, setChanged] = useState(false);
  const close = () => {
    setOpen(false);
    if (changed) {
      setChanged(false);
      onChanged?.();
    }
  };
  if (!canRequestReturn(order) && !open) return null;

  return (
    <>
      <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle text-xs" data-testid="return-panel">
        <p className="text-slate-600 dark:text-slate-400">
          {bn ? "ত্রুটিপূর্ণ বা ভুল পণ্য পেলে রিটার্ন করতে পারবেন। শেষ তারিখ:" : "Received a damaged or wrong item? You can return it until"}{" "}
          <strong className="text-slate-900 dark:text-white">{order.return_eligible_until ? formatDate(order.return_eligible_until, language) : ""}</strong>
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 transition shrink-0"
          data-testid="return-items"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>{bn ? "পণ্য রিটার্ন" : "Return items"}</span>
        </button>
      </div>
      {open && <ReturnRequestDialog order={order} actor={actor} onClose={close} onDone={() => setChanged(true)} />}
    </>
  );
}
