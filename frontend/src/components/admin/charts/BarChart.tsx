"use client";

/**
 * BarChart: vertical bars for one series, dependency-free SVG.
 *   <BarChart data={[{ label: "Mon", value: 12 }, ...]} format="number" height={200} />
 * `format` as in LineChart ("money" = integer poisha shown as BDT). Hover or focus a bar for its value; a hidden data table serves
 * screen readers. Colour via currentColor (`colorClass`, default emerald). Empty data shows "No data yet".
 */

import React, { useState } from "react";
import { compact, formatChartValue, niceMax, ticks, type ChartPoint, type ValueFormat } from "./geometry";
import { ChartEmpty } from "./LineChart";
import { useAdminLanguage } from "../i18n";

const W = 640;
const PAD = { top: 12, right: 16, bottom: 26, left: 44 };

export function BarChart({ data, format = "number", height = 200, colorClass = "text-emerald-500", ariaLabel }: { data: ChartPoint[]; format?: ValueFormat; height?: number; colorClass?: string; ariaLabel?: string }) {
  const language = useAdminLanguage();
  const [hover, setHover] = useState<number | null>(null);
  if (data.length === 0) return <ChartEmpty height={height} label={ariaLabel} language={language} />;

  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(0, ...data.map((p) => p.value)));
  const slot = plotW / data.length;
  const barW = Math.min(48, slot * 0.64);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const everyNth = Math.max(1, Math.ceil(data.length / 10));
  const summary = ariaLabel ?? "Bar chart";

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full h-auto select-none" role="img" aria-label={summary} onPointerLeave={() => setHover(null)}>
        <title>{summary}</title>
        {ticks(max).map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="stroke-slate-200 dark:stroke-slate-800" />
            <text x={PAD.left - 6} y={y(t) + 3} textAnchor="end" className="fill-slate-500 dark:fill-slate-400" fontSize={10}>
              {compact(format === "money" ? t / 100 : t)}
            </text>
          </g>
        ))}
        <g className={colorClass}>
          {data.map((p, i) => {
            const x = PAD.left + slot * i + (slot - barW) / 2;
            const h = Math.max(p.value > 0 ? 1 : 0, (p.value / max) * plotH);
            return (
              <rect
                key={i}
                x={x}
                y={PAD.top + plotH - h}
                width={barW}
                height={h}
                rx={3}
                fill="currentColor"
                opacity={hover === null || hover === i ? 1 : 0.45}
                tabIndex={0}
                aria-label={`${p.label}: ${formatChartValue(p.value, format, language)}`}
                onPointerEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              />
            );
          })}
        </g>
        {data.map((p, i) =>
          i % everyNth === 0 ? (
            <text key={i} x={PAD.left + slot * i + slot / 2} y={height - 8} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" fontSize={10}>
              {p.label}
            </text>
          ) : null,
        )}
      </svg>

      {hover !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-[11px] shadow-lg"
          style={{ left: `${((PAD.left + slot * hover + slot / 2) / W) * 100}%`, transform: hover > data.length / 2 ? "translateX(-105%)" : "translateX(5%)" }}
          role="status"
        >
          <p className="font-bold">{data[hover].label}</p>
          <p className="font-mono font-bold">{formatChartValue(data[hover].value, format, language)}</p>
        </div>
      )}

      <table className="sr-only">
        <caption>{summary}</caption>
        <tbody>
          {data.map((p, i) => (
            <tr key={i}>
              <th scope="row">{p.label}</th>
              <td>{formatChartValue(p.value, format, language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
