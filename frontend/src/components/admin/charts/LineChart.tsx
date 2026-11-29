"use client";

/**
 * LineChart: one or more series over shared x labels, dependency-free SVG.
 *   <LineChart series={[{ name: "Sales", data: [{ label: "1 Nov", value: 120000 }, ...] }]} format="money" height={220} />
 * - `format`: "number" | "money" (values are integer poisha, shown as BDT through lib/api/money.ts) | (n) => string.
 * - Hover or touch shows a tooltip with every series at that x; the chart is also exposed as a hidden data table for screen readers.
 * - Colours are currentColor + Tailwind text classes, so it follows light and dark mode. Empty data shows a quiet "No data" message.
 */

import React, { useId, useState } from "react";
import { areaPath, compact, formatChartValue, linePath, nearestIndex, niceMax, PALETTE, ticks, xPositions, type ChartSeries, type ValueFormat } from "./geometry";
import { useAdminLanguage } from "../i18n";

const W = 640;
const PAD = { top: 12, right: 16, bottom: 26, left: 44 };

export function LineChart({ series, format = "number", height = 220, area = true, ariaLabel }: { series: ChartSeries[]; format?: ValueFormat; height?: number; area?: boolean; ariaLabel?: string }) {
  const language = useAdminLanguage();
  const uid = useId();
  const [hover, setHover] = useState<number | null>(null);
  const labels = series[0]?.data.map((p) => p.label) ?? [];
  const hasData = series.some((s) => s.data.length > 0);

  if (!hasData) return <ChartEmpty height={height} label={ariaLabel} language={language} />;

  const plotH = height - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.data.map((p) => p.value))));
  const xs = xPositions(labels.length, PAD.left, W - PAD.right);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const axis = (v: number) => compact(format === "money" ? v / 100 : v);
  const everyNth = Math.max(1, Math.ceil(labels.length / 7));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    setHover(nearestIndex(xs, x));
  };

  const summary = ariaLabel ?? series.map((s) => s.name).join(", ");

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full h-auto select-none touch-pan-y" role="img" aria-label={summary} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <title>{summary}</title>
        {ticks(max).map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t) + 3} textAnchor="end" className="fill-slate-500 dark:fill-slate-400" fontSize={10}>
              {axis(t)}
            </text>
          </g>
        ))}
        {labels.map((label, i) =>
          i % everyNth === 0 ? (
            <text key={i} x={xs[i]} y={height - 8} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" fontSize={10}>
              {label}
            </text>
          ) : null,
        )}
        {series.map((s, si) => {
          const sx = xPositions(s.data.length, PAD.left, W - PAD.right);
          const sy = s.data.map((p) => y(p.value));
          return (
            <g key={s.name} className={PALETTE[si % PALETTE.length]}>
              {area && si === 0 && (
                <>
                  <defs>
                    <linearGradient id={`${uid}-g`} x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="currentColor" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <path d={areaPath(sx, sy, PAD.top + plotH)} fill={`url(#${uid}-g)`} />
                </>
              )}
              <path d={linePath(sx, sy)} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {s.data.length <= 31 && s.data.map((p, i) => <circle key={i} cx={sx[i]} cy={sy[i]} r={hover === i ? 4 : 2.5} fill="currentColor" className="stroke-white dark:stroke-slate-900" strokeWidth={1.5} />)}
            </g>
          );
        })}
        {hover !== null && <line x1={xs[hover]} x2={xs[hover]} y1={PAD.top} y2={PAD.top + plotH} className="stroke-slate-300 dark:stroke-slate-600" strokeDasharray="3 3" />}
      </svg>

      {hover !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-[11px] shadow-lg"
          style={{ left: `${(xs[hover] / W) * 100}%`, transform: hover > labels.length / 2 ? "translateX(-105%)" : "translateX(5%)" }}
          role="status"
        >
          <p className="font-bold">{labels[hover]}</p>
          {series.map((s, si) => (
            <p key={s.name} className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full bg-current ${PALETTE[si % PALETTE.length]}`} />
              {series.length > 1 && <span>{s.name}:</span>}
              <span className="font-mono font-bold">{s.data[hover] ? formatChartValue(s.data[hover].value, format, language) : "-"}</span>
            </p>
          ))}
        </div>
      )}

      <table className="sr-only">
        <caption>{summary}</caption>
        <tbody>
          {labels.map((label, i) => (
            <tr key={i}>
              <th scope="row">{label}</th>
              {series.map((s) => (
                <td key={s.name}>{s.data[i] ? formatChartValue(s.data[i].value, format, language) : ""}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ChartEmpty({ height, label, language }: { height: number; label?: string; language: "en" | "bn" }) {
  return (
    <div className="flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl" style={{ height }} role="img" aria-label={label ? `${label}: ${language === "bn" ? "কোনো তথ্য নেই" : "no data"}` : language === "bn" ? "কোনো তথ্য নেই" : "No data"}>
      {language === "bn" ? "কোনো তথ্য নেই" : "No data yet"}
    </div>
  );
}
