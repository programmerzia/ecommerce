"use client";

/**
 * Building blocks of the dashboard and report screens.
 * - `Widget`: a titled card for one report call. Shows a skeleton while the first load runs, an error with "Try again" when it fails
 *   (the other widgets keep working), and `children(data)` otherwise.
 * - `MetricStrip` / `Metric`: a row of small labelled figures (the totals strip).
 */

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { cardClass } from "../ui";
import { describeError } from "@/lib/api/errors";
import { tr, useAdminLanguage, type Bi } from "../i18n";
import type { ReportState } from "./useReport";

export function Skeleton({ height = 120 }: { height?: number }) {
  return <div className="rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" style={{ height }} aria-busy="true" />;
}

export function Widget<T>({
  title,
  subtitle,
  state,
  children,
  action,
  height = 160,
  className = "",
  testId,
}: {
  title: Bi;
  subtitle?: Bi;
  state: ReportState<T>;
  children: (data: T) => React.ReactNode;
  action?: React.ReactNode;
  height?: number;
  className?: string;
  testId?: string;
}) {
  const language = useAdminLanguage();
  const { data, error, loading, reload } = state;
  return (
    <section className={`${cardClass} p-5 space-y-4 break-inside-avoid ${className}`} data-testid={testId} aria-busy={loading}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{tr(title, language)}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400">{tr(subtitle, language)}</p>}
        </div>
        {action}
      </div>
      {error && !data ? (
        <div role="alert" className="flex flex-col items-center gap-2 py-6 text-center">
          <AlertTriangle className="w-5 h-5 text-rose-500" aria-hidden="true" />
          <p className="text-xs text-slate-600 dark:text-slate-300">{describeError(error, language).title}</p>
          <button type="button" onClick={reload} className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline print:hidden">
            <RotateCcw className="w-3.5 h-3.5" />
            {language === "bn" ? "আবার চেষ্টা করুন" : "Try again"}
          </button>
        </div>
      ) : data ? (
        <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>{children(data)}</div>
      ) : (
        <Skeleton height={height} />
      )}
    </section>
  );
}

export function Metric({ label, value, hint, tone }: { label: Bi; value: React.ReactNode; hint?: React.ReactNode; tone?: "danger" | "warning" }) {
  const language = useAdminLanguage();
  const color = tone === "danger" ? "text-rose-600 dark:text-rose-400" : tone === "warning" ? "text-amber-600 dark:text-amber-400" : "text-slate-900 dark:text-white";
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{tr(label, language)}</p>
      <p className={`text-lg font-black font-mono truncate ${color}`}>{value}</p>
      {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function MetricStrip({ children, columns = 4 }: { children: React.ReactNode; columns?: 2 | 3 | 4 | 6 }) {
  const cols = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4", 6: "sm:grid-cols-3 lg:grid-cols-6" }[columns];
  return <div className={`grid grid-cols-2 ${cols} gap-4`}>{children}</div>;
}
