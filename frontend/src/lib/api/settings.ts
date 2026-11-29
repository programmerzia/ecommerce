/**
 * Public store settings: the storefront's source for the store name, contact details, social links, announcement strip,
 * free-delivery threshold, COD limit and return window. Endpoint: docs/API_CONTRACT.md §5.18c (`GET /settings/public`, no auth).
 *
 * The root layout reads it once on the server (`loadPublicSettings`, revalidated every 5 minutes) and hands it to
 * `StoreSettingsProvider` (context/StoreSettingsContext.tsx). Everything here is pure so the mapping and the fallbacks
 * are tested without a DOM. When the API is unreachable, or a field is missing or the wrong type, the fallback value is used
 * and the pages still render.
 */

import type { Language } from "@/types";
import { api } from "./client";
import { formatMoney, money, type Money } from "./money";
import { toBengaliNumber } from "@/lib/formatters";

export interface PublicSettings {
  store_name: string;
  store_name_bn: string;
  store_phone: string;
  store_email: string;
  store_address: string;
  store_address_bn: string;
  whatsapp_number: string;
  facebook_url: string;
  instagram_url: string;
  youtube_url: string;
  tiktok_url: string;
  topbar_message_en: string;
  topbar_message_bn: string;
  store_logo_url: string;
  free_delivery_threshold: Money;
  cod_limit: Money;
  return_window_days: number;
  vat_rate_bp: number;
  vat_inclusive: boolean;
  /** Not in the response yet: read defensively. */
  vat_bin: string;
}

/** What the pages show when the API cannot be reached. No contact details: a link with nothing behind it is hidden. */
export const FALLBACK_SETTINGS: PublicSettings = {
  store_name: "Vivacom",
  store_name_bn: "",
  store_phone: "",
  store_email: "",
  store_address: "",
  store_address_bn: "",
  whatsapp_number: "",
  facebook_url: "",
  instagram_url: "",
  youtube_url: "",
  tiktok_url: "",
  topbar_message_en: "",
  topbar_message_bn: "",
  store_logo_url: "",
  free_delivery_threshold: money(200000),
  cod_limit: money(1500000),
  return_window_days: 7,
  vat_rate_bp: 0,
  vat_inclusive: true,
  vat_bin: "",
};

const text = (value: unknown, fallback: string): string => (typeof value === "string" ? value.trim() : fallback);
const whole = (value: unknown, fallback: number): number => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : fallback);
const amount = (value: unknown, fallback: Money): Money => {
  if (typeof value === "object" && value !== null && "amount" in value) {
    const poisha = (value as { amount: unknown }).amount;
    if (typeof poisha === "number" && Number.isFinite(poisha) && poisha >= 0) return money(poisha);
  }
  return fallback;
};

/** Any JSON in, a complete PublicSettings out. */
export function normalizePublicSettings(raw: unknown): PublicSettings {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const f = FALLBACK_SETTINGS;
  return {
    store_name: text(r.store_name, f.store_name) || f.store_name,
    store_name_bn: text(r.store_name_bn, ""),
    store_phone: text(r.store_phone, ""),
    store_email: text(r.store_email, ""),
    store_address: text(r.store_address, ""),
    store_address_bn: text(r.store_address_bn, ""),
    whatsapp_number: text(r.whatsapp_number, ""),
    facebook_url: text(r.facebook_url, ""),
    instagram_url: text(r.instagram_url, ""),
    youtube_url: text(r.youtube_url, ""),
    tiktok_url: text(r.tiktok_url, ""),
    topbar_message_en: text(r.topbar_message_en, ""),
    topbar_message_bn: text(r.topbar_message_bn, ""),
    store_logo_url: text(r.store_logo_url, ""),
    free_delivery_threshold: amount(r.free_delivery_threshold, f.free_delivery_threshold),
    cod_limit: amount(r.cod_limit, f.cod_limit),
    return_window_days: whole(r.return_window_days, f.return_window_days),
    vat_rate_bp: whole(r.vat_rate_bp, 0),
    vat_inclusive: typeof r.vat_inclusive === "boolean" ? r.vat_inclusive : true,
    vat_bin: text(r.vat_bin, ""),
  };
}

/** `GET /settings/public`. Cached by Next for five minutes when called from a Server Component. */
export const publicSettings = async (): Promise<PublicSettings> =>
  normalizePublicSettings(await api.get<unknown>("/settings/public", { next: { revalidate: 300 } }));

/** Never throws: the fallback when the API is down. */
export async function loadPublicSettings(): Promise<PublicSettings> {
  try {
    return await publicSettings();
  } catch {
    return FALLBACK_SETTINGS;
  }
}

// ---------------------------------------------------------------------------
// Derived text
// ---------------------------------------------------------------------------

export const storeNameFor = (s: PublicSettings, language: Language): string => (language === "bn" && s.store_name_bn ? s.store_name_bn : s.store_name);
export const storeAddressFor = (s: PublicSettings, language: Language): string => (language === "bn" && s.store_address_bn ? s.store_address_bn : s.store_address);

/** The announcement strip: the admin's message for the language (or the other language), else built from the free-delivery threshold, else "". */
export function topbarMessage(s: PublicSettings, language: Language): string {
  const own = language === "bn" ? s.topbar_message_bn : s.topbar_message_en;
  const other = language === "bn" ? s.topbar_message_en : s.topbar_message_bn;
  if (own) return own;
  if (other) return other;
  if (s.free_delivery_threshold.amount <= 0) return "";
  const threshold = formatMoney(s.free_delivery_threshold, language);
  return language === "bn" ? `${threshold} বা তার বেশি অর্ডারে ফ্রি ডেলিভারি` : `Free delivery on orders of ${threshold} or more`;
}

/** wa.me wants digits with the country code: 01711223344, +8801711223344 and 8801711223344 all become 8801711223344. */
export function whatsappDigits(number: string): string {
  const digits = number.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0")) return `880${digits.slice(1)}`;
  return digits;
}

export function whatsappLink(s: PublicSettings, message: string): string | null {
  const digits = whatsappDigits(s.whatsapp_number);
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}

export type SocialKey = "facebook" | "instagram" | "youtube" | "tiktok";

/** The social links that are filled in and are real http(s) links; an empty one is simply absent. */
export function socialLinks(s: PublicSettings): { key: SocialKey; label: string; url: string }[] {
  const all: { key: SocialKey; label: string; url: string }[] = [
    { key: "facebook", label: "Facebook", url: s.facebook_url },
    { key: "instagram", label: "Instagram", url: s.instagram_url },
    { key: "youtube", label: "YouTube", url: s.youtube_url },
    { key: "tiktok", label: "TikTok", url: s.tiktok_url },
  ];
  return all.filter((l) => /^https?:\/\//i.test(l.url));
}

/** "7" / "৭" for the return window; null when returns are switched off (0 days). */
export function returnWindowText(s: PublicSettings, language: Language): string | null {
  if (s.return_window_days <= 0) return null;
  return language === "bn" ? toBengaliNumber(s.return_window_days) : String(s.return_window_days);
}

/** The store's own details as they appear on printed documents (invoice, packing slip, labels). */
export function storeInfoFrom(s: PublicSettings, language: Language) {
  return {
    name: storeNameFor(s, language),
    address: storeAddressFor(s, language),
    phone: s.store_phone,
    email: s.store_email,
    vatBin: s.vat_bin,
  };
}
export type StoreInfo = ReturnType<typeof storeInfoFrom>;
