"use client";

/**
 * StatCard: a headline number with a label, optional hint, icon, trend and sparkline.
 *   <StatCard label={{ en: "Orders today", bn: "আজকের অর্ডার" }} value="42" hint="3 need review" icon={<ShoppingBag/>} tone="warning" href="/admin/orders" sparkline={[1,4,2,6]} />
 * `value` is already formatted by the caller (use formatMoney for money). `href` makes the whole card a link (a quick link to the filtered list).
 * `testId` goes on the value element. `trend`: `{ label: "+12%", direction: "up" | "down" | "flat" }`. `loading` shows a skeleton. `tone` tints the icon: emerald (default), warning, danger, info.
 */

import React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import { Sparkline } from "./charts/Sparkline";
import { tr, useAdminLanguage, type Bi } from "./i18n";

const ICON_TONE = {
  emerald: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  warning: "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
  danger: "bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300",
  info: "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300",
} as const;

export interface StatCardProps {
  label: Bi;
  value: React.ReactNode;
  hint?: Bi;
  icon?: React.ReactNode;
  tone?: keyof typeof ICON_TONE;
  href?: string;
  trend?: { label: string; direction: "up" | "down" | "flat" };
  sparkline?: number[];
  loading?: boolean;
  testId?: string;
}

export function StatCard({ label, value, hint, icon, tone = "emerald", href, trend, sparkline, loading = false, testId }: StatCardProps) {
  const language = useAdminLanguage();
  const TrendIcon = trend?.direction === "up" ? ArrowUpRight : trend?.direction === "down" ? ArrowDownRight : Minus;
  const body = (
    <div className={`h-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-subtle transition ${href ? "hover:border-emerald-400 dark:hover:border-emerald-600" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{tr(label, language)}</p>
          {loading ? (
            <div className="h-7 w-24 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />
          ) : (
            <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tight font-mono truncate" data-testid={testId}>{value}</p>
          )}
        </div>
        {icon && <div className={`p-2 rounded-xl shrink-0 [&>svg]:w-4 [&>svg]:h-4 ${ICON_TONE[tone]}`}>{icon}</div>}
      </div>
      <div className="mt-2 flex items-end justify-between gap-3 min-h-[1.5rem]">
        <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
          {trend && (
            <span className={`inline-flex items-center gap-0.5 font-bold ${trend.direction === "up" ? "text-emerald-600 dark:text-emerald-400" : trend.direction === "down" ? "text-red-600 dark:text-red-400" : ""}`}>
              <TrendIcon className="w-3 h-3" aria-hidden="true" />
              {trend.label}
            </span>
          )}
          {hint && <p>{tr(hint, language)}</p>}
        </div>
        {sparkline && sparkline.length > 1 && <Sparkline values={sparkline} />}
        {href && !sparkline && <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl">
      {body}
    </Link>
  ) : (
    body
  );
}
