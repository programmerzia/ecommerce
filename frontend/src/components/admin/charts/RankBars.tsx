"use client";

/**
 * RankBars: horizontal bars for a ranking (top products, share by category), dependency-free.
 *   <RankBars data={[{ label: "Panjabi", value: 120000 }, ...]} format="money" />
 * Rows keep the order given (rank them first). The bar width is value / largest value; `format` as in LineChart ("money" = integer poisha).
 * Each row is a labelled value, so it reads as a list to screen readers. Colour via currentColor (`colorClass`, default emerald).
 */

import React from "react";
import { formatChartValue, type ChartPoint, type ValueFormat } from "./geometry";
import { ChartEmpty } from "./LineChart";
import { useAdminLanguage } from "../i18n";

export function RankBars({ data, format = "number", colorClass = "text-emerald-500", ariaLabel }: { data: ChartPoint[]; format?: ValueFormat; colorClass?: string; ariaLabel?: string }) {
  const language = useAdminLanguage();
  if (data.length === 0) return <ChartEmpty height={120} label={ariaLabel} language={language} />;
  const max = Math.max(...data.map((p) => p.value), 1);
  return (
    <ol className="space-y-2" aria-label={ariaLabel}>
      {data.map((p, i) => (
        <li key={`${p.label}-${i}`} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate text-slate-700 dark:text-slate-300" title={p.label}>
              <span className="font-mono text-slate-400 mr-1.5">{i + 1}</span>
              {p.label}
            </span>
            <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">{formatChartValue(p.value, format, language)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
            <div className={`h-full rounded-full bg-current ${colorClass}`} style={{ width: `${Math.max(p.value > 0 ? 2 : 0, (p.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
