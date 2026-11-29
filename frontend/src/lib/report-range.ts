/**
 * Report date ranges: pure rules, no React, unit-tested (tests/admin-reports.test.mjs).
 *
 * The API counts Asia/Dhaka calendar days (`from` and `to` are Y-m-d, both inclusive, at most 366 days). Dhaka is a fixed UTC+6 (no
 * daylight saving), so "today" is the UTC clock plus six hours, never the browser's timezone. Days are handled as Y-m-d strings and
 * moved with UTC arithmetic so nothing depends on the machine's zone.
 */

import { toBengaliNumber } from "@/lib/formatters";
import type { Language } from "@/types";

export const BUSINESS_TIMEZONE = "Asia/Dhaka";
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
export const MAX_RANGE_DAYS = 366;
const DAY_MS = 86_400_000;

export interface DateRange {
  from: string;
  to: string;
}

export type PresetId = "today" | "yesterday" | "last7" | "last30" | "thisMonth" | "lastMonth" | "thisYear" | "custom";
export type ReportGroup = "day" | "week" | "month";
export type RangeProblem = "invalid" | "order" | "too_long";

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDay(day: string): number | null {
  const m = DAY_PATTERN.exec(day);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? t : null;
}

const fmt = (t: number): string => new Date(t).toISOString().slice(0, 10);

export const isValidDay = (day: string): boolean => parseDay(day) !== null;

/** The Asia/Dhaka calendar day of an instant, e.g. 2026-11-29T18:30Z is already 2026-11-30 in Dhaka. */
export function dhakaToday(now: Date = new Date()): string {
  return fmt(now.getTime() + DHAKA_OFFSET_MS);
}

export function addDays(day: string, n: number): string {
  const t = parseDay(day);
  if (t === null) throw new RangeError(`Invalid day: ${day}`);
  return fmt(t + n * DAY_MS);
}

/** Days from `from` to `to`, both inclusive. NaN when either is not a valid day. */
export function daysInclusive(from: string, to: string): number {
  const a = parseDay(from);
  const b = parseDay(to);
  if (a === null || b === null) return NaN;
  return Math.round((b - a) / DAY_MS) + 1;
}

const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

/** The range a preset stands for on the Dhaka day `now`. `custom` has none. */
export function presetRange(id: PresetId, now: Date = new Date()): DateRange | null {
  const today = dhakaToday(now);
  switch (id) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const y = addDays(today, -1);
      return { from: y, to: y };
    }
    case "last7":
      return { from: addDays(today, -6), to: today };
    case "last30":
      return { from: addDays(today, -29), to: today };
    case "thisMonth":
      return { from: monthStart(today), to: today };
    case "lastMonth": {
      const lastOfPrevious = addDays(monthStart(today), -1);
      return { from: monthStart(lastOfPrevious), to: lastOfPrevious };
    }
    case "thisYear":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    default:
      return null;
  }
}

export const PRESETS: { id: PresetId; en: string; bn: string }[] = [
  { id: "today", en: "Today", bn: "আজ" },
  { id: "yesterday", en: "Yesterday", bn: "গতকাল" },
  { id: "last7", en: "Last 7 days", bn: "গত ৭ দিন" },
  { id: "last30", en: "Last 30 days", bn: "গত ৩০ দিন" },
  { id: "thisMonth", en: "This month", bn: "এই মাস" },
  { id: "lastMonth", en: "Last month", bn: "গত মাস" },
  { id: "thisYear", en: "This year", bn: "এই বছর" },
  { id: "custom", en: "Custom", bn: "কাস্টম" },
];

/** The preset a range equals today, or "custom". */
export function matchPreset(range: DateRange, now: Date = new Date()): PresetId {
  for (const p of PRESETS) {
    const r = presetRange(p.id, now);
    if (r && r.from === range.from && r.to === range.to) return p.id;
  }
  return "custom";
}

/** null when the range can be sent to the API, otherwise why not. */
export function validateRange(range: DateRange): RangeProblem | null {
  if (!isValidDay(range.from) || !isValidDay(range.to)) return "invalid";
  const days = daysInclusive(range.from, range.to);
  if (days < 1) return "order";
  if (days > MAX_RANGE_DAYS) return "too_long";
  return null;
}

export function rangeProblemMessage(problem: RangeProblem, language: Language): string {
  const bn = language === "bn";
  if (problem === "invalid") return bn ? "তারিখ সঠিক নয়।" : "Enter valid dates.";
  if (problem === "order") return bn ? "শুরুর তারিখ শেষ তারিখের আগে হতে হবে।" : "The start date must not be after the end date.";
  return bn ? `সর্বোচ্চ ${toBengaliNumber(MAX_RANGE_DAYS)} দিনের রেঞ্জ নেওয়া যায়।` : `A range can be at most ${MAX_RANGE_DAYS} days.`;
}

/** The series grouping that keeps a chart readable: days up to 31, weeks up to about four months, then months. */
export function chooseGroup(range: DateRange): ReportGroup {
  const days = daysInclusive(range.from, range.to);
  if (!(days > 0) || days <= 31) return "day";
  return days <= 120 ? "week" : "month";
}

/** The range when the URL has none (or a bad one): the last 30 days, as the API's default. */
export function rangeFromParams(from: string | null | undefined, to: string | null | undefined, now: Date = new Date()): DateRange {
  const candidate = { from: from ?? "", to: to ?? "" };
  return validateRange(candidate) === null ? candidate : (presetRange("last30", now) as DateRange);
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_BN = ["জানু", "ফেব", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টে", "অক্টো", "নভে", "ডিসে"];

/** "29 Nov" for days and weeks, "Nov 2026" for months; Bangla numerals and month names in Bangla. */
export function bucketLabel(date: string, group: ReportGroup, language: Language): string {
  const m = DAY_PATTERN.exec(date);
  if (!m) return date;
  const monthIndex = Number(m[2]) - 1;
  const month = (language === "bn" ? MONTHS_BN : MONTHS_EN)[monthIndex] ?? m[2];
  const num = (n: number | string) => (language === "bn" ? toBengaliNumber(n) : String(n));
  return group === "month" ? `${month} ${num(m[1])}` : `${num(Number(m[3]))} ${month}`;
}

/** "29 Nov 2026" */
export function dayLabel(date: string, language: Language): string {
  const m = DAY_PATTERN.exec(date);
  if (!m) return date;
  return `${bucketLabel(date, "day", language)} ${language === "bn" ? toBengaliNumber(m[1]) : m[1]}`;
}

/**
 * Integer basis points as a percentage: 9090 -> "90.9%", -250 -> "-2.5%", null -> "-". `signed` adds "+" to gains (for changes).
 * Bangla numerals when `language` is "bn". The one formatter for every share, rate and change on the reporting screens.
 */
export function formatBp(bp: number | null | undefined, language: Language = "en", options: { signed?: boolean } = {}): string {
  if (bp === null || bp === undefined || !Number.isFinite(bp)) return "-";
  const abs = Math.abs(Math.round(bp));
  const whole = Math.trunc(abs / 100);
  const frac = abs % 100;
  let text = frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, "0").replace(/0$/, "")}`;
  if (language === "bn") text = toBengaliNumber(text);
  const sign = bp < 0 && abs > 0 ? "-" : options.signed && abs > 0 ? "+" : "";
  return `${sign}${text}%`;
}

/** A StatCard trend from a change in basis points; undefined when there is nothing to compare with. */
export function trendFromBp(bp: number | null | undefined, language: Language = "en"): { label: string; direction: "up" | "down" | "flat" } | undefined {
  if (bp === null || bp === undefined) return undefined;
  return { label: formatBp(bp, language, { signed: true }), direction: bp > 0 ? "up" : bp < 0 ? "down" : "flat" };
}
