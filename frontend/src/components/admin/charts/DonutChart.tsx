"use client";

/**
 * DonutChart: shares of a whole (payment methods, order statuses), dependency-free SVG with a legend.
 *   <DonutChart data={[{ label: "COD", value: 70 }, { label: "bKash", value: 30 }]} format="number" centerLabel="Orders" />
 * Slices with a zero or negative value are skipped. The centre shows the total (formatted with `format`, "money" = integer poisha as BDT)
 * and `centerLabel`. Hover a slice or legend row to highlight it. Empty or all-zero data shows "No data yet".
 */

import React, { useState } from "react";
import { arcPath, donutSegments, formatChartValue, PALETTE, type DonutSlice, type ValueFormat } from "./geometry";
import { ChartEmpty } from "./LineChart";
import { useAdminLanguage } from "../i18n";

export function DonutChart({ data, format = "number", centerLabel, size = 180, ariaLabel }: { data: DonutSlice[]; format?: ValueFormat; centerLabel?: string; size?: number; ariaLabel?: string }) {
  const language = useAdminLanguage();
  const [hover, setHover] = useState<number | null>(null);
  const segments = donutSegments(data);
  if (segments.length === 0) return <ChartEmpty height={size} label={ariaLabel} language={language} />;

  const total = segments.reduce((s, seg) => s + seg.slice.value, 0);
  const c = size / 2;
  const summary = ariaLabel ?? "Donut chart";

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={summary} onPointerLeave={() => setHover(null)}>
          <title>{summary}</title>
          {segments.map((seg) => (
            <path
              key={seg.index}
              d={arcPath(c, c, c - 2, c * 0.62, seg.start, seg.end)}
              fill="currentColor"
              className={`${seg.slice.colorClass ?? PALETTE[seg.index % PALETTE.length]} stroke-white dark:stroke-slate-900 transition-opacity`}
              strokeWidth={2}
              opacity={hover === null || hover === seg.index ? 1 : 0.4}
              onPointerEnter={() => setHover(seg.index)}
            >
              <title>{`${seg.slice.label}: ${formatChartValue(seg.slice.value, format, language)} (${Math.round(seg.share * 100)}%)`}</title>
            </path>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
          <span className="font-black font-mono text-slate-900 dark:text-white text-sm">{formatChartValue(hover === null ? total : data[hover].value, format, language)}</span>
          {(hover !== null ? data[hover].label : centerLabel) && <span className="text-[10px] text-slate-500 dark:text-slate-400 max-w-[5.5rem] truncate">{hover !== null ? data[hover].label : centerLabel}</span>}
        </div>
      </div>

      <ul className="space-y-1.5 text-xs min-w-[8rem]">
        {data.map((slice, i) => (
          <li key={i} className="flex items-center gap-2" onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
            <span className={`w-2.5 h-2.5 rounded-full bg-current ${slice.colorClass ?? PALETTE[i % PALETTE.length]}`} aria-hidden="true" />
            <span className="text-slate-700 dark:text-slate-300">{slice.label}</span>
            <span className="ml-auto font-mono font-bold text-slate-900 dark:text-white">{formatChartValue(slice.value, format, language)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
