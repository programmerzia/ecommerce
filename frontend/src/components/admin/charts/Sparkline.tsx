"use client";

/**
 * Sparkline: a tiny trend line with no axes, for StatCards and table cells.
 *   <Sparkline values={[3, 5, 4, 9]} />
 * It is decorative-with-a-summary: `role="img"` with an aria-label giving the first, last and peak value; hover shows the point value in a native tooltip.
 * Fewer than two values renders nothing. `colorClass` is a Tailwind text colour (default emerald); `format` as in LineChart.
 */

import React from "react";
import { formatChartValue, linePath, xPositions, type ValueFormat } from "./geometry";
import { useAdminLanguage } from "../i18n";

export function Sparkline({ values, width = 84, height = 28, colorClass = "text-emerald-500", format = "number" }: { values: number[]; width?: number; height?: number; colorClass?: string; format?: ValueFormat }) {
  const language = useAdminLanguage();
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const xs = xPositions(values.length, 2, width - 2);
  const ys = values.map((v) => height - 3 - ((v - min) / span) * (height - 6));
  const f = (n: number) => formatChartValue(n, format, language);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`Trend: from ${f(values[0])} to ${f(values[values.length - 1])}, peak ${f(max)}`} className={colorClass}>
      <path d={linePath(xs, ys)} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => (
        <circle key={i} cx={xs[i]} cy={ys[i]} r={i === values.length - 1 ? 2.5 : 6} fill={i === values.length - 1 ? "currentColor" : "transparent"}>
          <title>{f(v)}</title>
        </circle>
      ))}
    </svg>
  );
}
