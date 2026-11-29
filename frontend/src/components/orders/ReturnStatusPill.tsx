"use client";

import React from "react";
import { useLocale } from "@/context/LocaleContext";
import { returnStatusLabel } from "@/lib/api";

const TONE: Record<string, string> = {
  requested: "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
  approved: "bg-blue-50 dark:bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-500/30",
  pickup_arranged: "bg-blue-50 dark:bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-500/30",
  received: "bg-violet-50 dark:bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-200 dark:border-violet-500/30",
  refunded: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
  rejected: "bg-red-50 dark:bg-red-500/15 text-red-800 dark:text-red-300 border-red-200 dark:border-red-500/30",
  cancelled: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
};

/** The colour badge for a return's status, in the reader's language. */
export function ReturnStatusPill({ status }: { status: string }) {
  const { language } = useLocale();
  return (
    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${TONE[status] ?? TONE.cancelled}`} data-testid="return-status">
      {returnStatusLabel(status, language)}
    </span>
  );
}
