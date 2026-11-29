/** Display helpers shared by the dashboard and the reports: counts, money, names and labels in the admin's language. Pure, no React. */

import { formatMoney, type Money } from "@/lib/api/money";
import { toBengaliNumber } from "@/lib/formatters";
import type { Language } from "@/types";

/** 12345 -> "12,345" (Indian grouping), Bangla numerals in Bangla. null or undefined -> "-". */
export function formatCount(value: number | null | undefined, language: Language = "en"): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-";
  const text = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value);
  return language === "bn" ? toBengaliNumber(text) : text;
}

/** A money value from the API; a figure that did not arrive as money shows a dash, never "NaN". */
export function formatMoneyOrDash(value: Money | null | undefined, language: Language = "en"): string {
  return typeof value?.amount === "number" ? formatMoney(value, language) : "-";
}

/** The name in the admin's language, falling back to English. */
export const pick = (row: { name_en: string; name_bn?: string | null }, language: Language): string => (language === "bn" ? row.name_bn || row.name_en : row.name_en);

/** "inside_dhaka" -> "Inside dhaka" */
export function humanize(code: string | null | undefined): string {
  if (!code) return "-";
  const text = code.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const ORDER_STATUS: Record<string, { en: string; bn: string }> = {
  pending_payment: { en: "Pending payment", bn: "পেমেন্টের অপেক্ষায়" },
  pending_confirmation: { en: "Pending confirmation", bn: "কনফার্মেশনের অপেক্ষায়" },
  confirmed: { en: "Confirmed", bn: "নিশ্চিত" },
  processing: { en: "Processing", bn: "প্রসেসিং" },
  shipped: { en: "Shipped", bn: "পাঠানো হয়েছে" },
  delivered: { en: "Delivered", bn: "ডেলিভারি হয়েছে" },
  completed: { en: "Completed", bn: "সম্পন্ন" },
  cancelled: { en: "Cancelled", bn: "বাতিল" },
  returned: { en: "Returned", bn: "ফেরত" },
  refunded: { en: "Refunded", bn: "রিফান্ড" },
};
export const orderStatusLabel = (status: string, language: Language): string => ORDER_STATUS[status]?.[language] ?? humanize(status);

const ZONES: Record<string, { en: string; bn: string }> = {
  inside_dhaka: { en: "Inside Dhaka", bn: "ঢাকার ভেতরে" },
  dhaka_suburbs: { en: "Dhaka suburbs", bn: "ঢাকার আশেপাশে" },
  outside_dhaka: { en: "Outside Dhaka", bn: "ঢাকার বাইরে" },
};
export const zoneLabel = (code: string, language: Language): string => ZONES[code]?.[language] ?? humanize(code);

const MOVEMENTS: Record<string, { en: string; bn: string }> = {
  receipt: { en: "Stock received", bn: "স্টক গ্রহণ" },
  reserve: { en: "Reserved", bn: "রিজার্ভ" },
  release: { en: "Released", bn: "রিলিজ" },
  deduct: { en: "Dispatched", bn: "ডিসপ্যাচ" },
  adjustment: { en: "Adjustment", bn: "অ্যাডজাস্টমেন্ট" },
  return: { en: "Returned to stock", bn: "ফেরত স্টক" },
};
export const movementLabel = (type: string, language: Language): string => MOVEMENTS[type]?.[language] ?? humanize(type);

/** Minutes as "45 min", "5 h 20 min", "2 d 3 h". null -> "-". */
export function formatDuration(minutes: number | null | undefined, language: Language = "en"): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) return "-";
  const m = Math.round(minutes);
  const n = (v: number) => formatCount(v, language);
  const [d, h, min] = language === "bn" ? ["দিন", "ঘণ্টা", "মিনিট"] : ["d", "h", "min"];
  if (m < 60) return `${n(m)} ${min}`;
  if (m < 1440) return m % 60 === 0 ? `${n(Math.floor(m / 60))} ${h}` : `${n(Math.floor(m / 60))} ${h} ${n(m % 60)} ${min}`;
  const hours = Math.floor((m % 1440) / 60);
  return hours === 0 ? `${n(Math.floor(m / 1440))} ${d}` : `${n(Math.floor(m / 1440))} ${d} ${n(hours)} ${h}`;
}
