/**
 * Chart toolkit: the pure geometry and formatting shared by LineChart, BarChart, DonutChart and Sparkline.
 * No React here so it is unit-tested directly.
 */

import { formatMoney } from "@/lib/api/money";
import type { Language } from "@/types";

export interface ChartPoint {
  label: string;
  value: number;
}

export interface ChartSeries {
  name: string;
  data: ChartPoint[];
}

/** "number" shows the value as is (grouped), "money" treats it as integer poisha and shows BDT (৳1,450). A function formats it your way. */
export type ValueFormat = "number" | "money" | ((value: number) => string);

export function formatChartValue(value: number, format: ValueFormat = "number", language: Language = "en"): string {
  if (typeof format === "function") return format(value);
  if (format === "money") return formatMoney({ amount: value, currency: "BDT" }, language);
  return new Intl.NumberFormat("en-IN").format(value);
}

/** A rounded-up axis maximum (1, 2, 2.5, 5 or 10 times a power of ten) so ticks land on tidy numbers. 0 gives 1. */
export function niceMax(max: number): number {
  if (!(max > 0)) return 1;
  const exp = Math.floor(Math.log10(max));
  const base = 10 ** exp;
  const fraction = max / base;
  const step = [1, 2, 2.5, 5, 10].find((s) => fraction <= s) ?? 10;
  return step * base;
}

/** `count + 1` evenly spaced values from 0 to `max`. */
export function ticks(max: number, count = 4): number[] {
  return Array.from({ length: count + 1 }, (_, i) => (max / count) * i);
}

/** Compact axis label: 1200 -> "1.2k", 3_400_000 -> "3.4M". Money axes pass poisha, so divide by 100 first. */
export function compact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${trim(value / 1_000_000)}M`;
  if (abs >= 1_000) return `${trim(value / 1_000)}k`;
  return trim(value);
}
const trim = (n: number) => String(Math.round(n * 10) / 10);

/** x positions for `n` points across [left, right]; one point sits in the middle. */
export function xPositions(n: number, left: number, right: number): number[] {
  if (n <= 1) return [(left + right) / 2];
  return Array.from({ length: n }, (_, i) => left + ((right - left) * i) / (n - 1));
}

/** SVG path "M x y L x y ..." through the points. Empty input gives "". */
export function linePath(xs: number[], ys: number[]): string {
  return xs.map((x, i) => `${i === 0 ? "M" : "L"}${round(x)} ${round(ys[i])}`).join(" ");
}

/** The same line closed down to `baseY`, for an area fill. */
export function areaPath(xs: number[], ys: number[], baseY: number): string {
  if (xs.length === 0) return "";
  return `${linePath(xs, ys)} L${round(xs[xs.length - 1])} ${round(baseY)} L${round(xs[0])} ${round(baseY)} Z`;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Index of the point nearest to `x` (in the same units as `xs`). -1 when there are none. */
export function nearestIndex(xs: number[], x: number): number {
  let best = -1;
  let bestDistance = Infinity;
  xs.forEach((px, i) => {
    const d = Math.abs(px - x);
    if (d < bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}

export interface DonutSlice {
  label: string;
  value: number;
  /** A Tailwind text colour class such as "text-emerald-500"; defaults come from `PALETTE`. */
  colorClass?: string;
}

/** Colour-blind-aware default order, as Tailwind `text-*` classes (the SVG uses currentColor). Light and dark both read well. */
export const PALETTE = ["text-emerald-500", "text-blue-500", "text-amber-500", "text-purple-500", "text-rose-500", "text-cyan-500", "text-slate-400"];

/** Arc segments for a donut: start/end angle in turns (0..1) for each positive slice. Zero or negative slices are skipped. */
export function donutSegments(slices: DonutSlice[]): { slice: DonutSlice; index: number; start: number; end: number; share: number }[] {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  if (total <= 0) return [];
  let cursor = 0;
  const out: { slice: DonutSlice; index: number; start: number; end: number; share: number }[] = [];
  slices.forEach((slice, index) => {
    if (slice.value <= 0) return;
    const share = slice.value / total;
    out.push({ slice, index, start: cursor, end: cursor + share, share });
    cursor += share;
  });
  return out;
}

/** SVG arc path for a ring segment between two turn positions. A full circle is drawn as two halves. */
export function arcPath(cx: number, cy: number, rOuter: number, rInner: number, start: number, end: number): string {
  const span = Math.min(end - start, 0.99999);
  const a0 = start * 2 * Math.PI - Math.PI / 2;
  const a1 = (start + span) * 2 * Math.PI - Math.PI / 2;
  const large = span > 0.5 ? 1 : 0;
  const p = (r: number, a: number) => `${round(cx + r * Math.cos(a))} ${round(cy + r * Math.sin(a))}`;
  return `M${p(rOuter, a0)} A${rOuter} ${rOuter} 0 ${large} 1 ${p(rOuter, a1)} L${p(rInner, a1)} A${rInner} ${rInner} 0 ${large} 0 ${p(rInner, a0)} Z`;
}
