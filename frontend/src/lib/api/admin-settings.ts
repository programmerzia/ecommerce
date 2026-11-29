/**
 * Admin settings. Endpoints: docs/API_CONTRACT.md §5.8 (`settings.view` to read, `settings.update` to write).
 *
 * Money settings are typed in taka and sent as integer poisha through `parseTakaToPoisha` (a string parse, never
 * `Number(text) * 100`). The VAT rate is typed as a percent and sent as basis points (`vat_rate_bp`).
 */

import { api } from "./client";
import { parsePercentToBps, bpsToPercentText } from "./coupons";
import { parseTakaToPoisha, poishaToTakaText } from "./admin-catalog";
import type { Money } from "./money";

export type SettingType = "money" | "int" | "string" | "bool";

export interface AdminSetting {
  key: string;
  group: string;
  type: SettingType;
  description: string;
  value: Money | number | string | boolean;
  default: Money | number | string | boolean;
}

/** The one setting that is an integer on the wire but is shown as a percentage. */
export const VAT_KEY = "vat_rate_bp";

export const GROUP_LABEL: Record<string, string> = {
  store: "Store details",
  shipping: "Delivery",
  orders: "Orders and cash on delivery",
  returns: "Returns",
  tax: "Tax",
  inventory: "Inventory",
  reviews: "Reviews",
};

/** Tab order: the groups the owner touches most first, anything the API adds later after them, alphabetically. */
export const GROUP_ORDER = ["store", "orders", "shipping", "tax", "returns", "inventory", "reviews"];
export const orderGroups = (groups: string[]): string[] =>
  [...groups].sort((a, b) => {
    const ia = GROUP_ORDER.indexOf(a);
    const ib = GROUP_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });

export const groupLabel = (group: string): string => GROUP_LABEL[group] ?? group.charAt(0).toUpperCase() + group.slice(1);

/** Plain-language labels; the API's `description` is the help text under them. */
export const SETTING_LABEL: Record<string, string> = {
  free_delivery_threshold: "Free delivery from (৳)",
  cod_limit: "Cash on delivery limit (৳)",
  cod_review_threshold: "COD review threshold (৳)",
  return_window_days: "Return window (days)",
  vat_rate_bp: "VAT rate (%)",
  store_name: "Store name",
  store_phone: "Support phone",
  store_email: "Support email",
  store_address: "Store address",
  store_name_bn: "Store name (Bangla)",
  store_address_bn: "Store address (Bangla)",
  whatsapp_number: "WhatsApp number",
  facebook_url: "Facebook page link",
  instagram_url: "Instagram profile link",
  youtube_url: "YouTube channel link",
  tiktok_url: "TikTok profile link",
  topbar_message_en: "Announcement strip (English)",
  topbar_message_bn: "Announcement strip (Bangla)",
  store_logo_url: "Logo image link",
  vat_inclusive: "Prices include VAT",
  vat_bin: "VAT BIN (printed on invoices)",
  cod_min_order: "Smallest COD order (৳)",
  refund_delivery_charge_on_full_return: "Refund delivery charge on a full return",
  low_stock_default_threshold: "Low-stock alert at (units)",
  reviews_auto_approve: "Publish reviews without moderation",
};

export type InputKind = "money" | "percent" | "int" | "bool" | "url" | "email" | "textarea" | "text";

const TEXTAREA_KEYS = new Set(["store_address", "store_address_bn", "topbar_message_en", "topbar_message_bn"]);

/** Which input a setting gets. */
export function inputKind(setting: Pick<AdminSetting, "key" | "type">): InputKind {
  if (setting.type === "money") return "money";
  if (setting.type === "bool") return "bool";
  if (setting.key === VAT_KEY) return "percent";
  if (setting.type === "int") return "int";
  if (setting.key.endsWith("_url")) return "url";
  if (setting.key.endsWith("_email")) return "email";
  if (TEXTAREA_KEYS.has(setting.key)) return "textarea";
  return "text";
}

/** Empty is allowed (it clears the link); otherwise a full http(s) address. */
export const isValidUrl = (text: string): boolean => text.trim() === "" || /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(text.trim());
const isValidEmail = (text: string): boolean => text.trim() === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

export const settingLabel = (s: Pick<AdminSetting, "key">): string => SETTING_LABEL[s.key] ?? s.key.replace(/_/g, " ");

const isMoney = (v: unknown): v is Money => typeof v === "object" && v !== null && "amount" in v;

/** What an input shows for a setting value. */
export function settingToText(setting: Pick<AdminSetting, "key" | "type">, value: AdminSetting["value"]): string {
  if (setting.type === "bool") return value === true ? "true" : "false";
  if (setting.type === "money") return isMoney(value) ? poishaToTakaText(value.amount) : "";
  if (setting.key === VAT_KEY) return bpsToPercentText(Number(value));
  return String(value ?? "");
}

/** Text -> wire value; `undefined` when the text is not valid for the type. */
export function textToSettingValue(setting: Pick<AdminSetting, "key" | "type">, text: string): number | string | boolean | undefined {
  if (setting.type === "bool") return text === "true";
  const kind = inputKind(setting);
  if (kind === "url") return isValidUrl(text) ? text.trim() : undefined;
  if (kind === "email") return isValidEmail(text) ? text.trim() : undefined;
  if (setting.type === "money") return parseTakaToPoisha(text) ?? undefined;
  if (setting.key === VAT_KEY) {
    if (text.trim() === "0" || text.trim() === "") return 0;
    return parsePercentToBps(text) ?? undefined;
  }
  if (setting.type === "int") return /^\d+$/.test(text.trim()) ? Number(text.trim()) : undefined;
  return text;
}

export function settingTextError(setting: Pick<AdminSetting, "key" | "type">): string {
  if (setting.type === "money") return "Enter an amount in taka, e.g. 1500 or 1500.50.";
  if (inputKind(setting) === "url") return "Enter a full link starting with https://";
  if (inputKind(setting) === "email") return "Enter a valid email address.";
  if (setting.key === VAT_KEY) return "Enter a percentage between 0 and 100, e.g. 15 or 7.5.";
  return "Enter a whole number.";
}

export type SettingsDraft = Record<string, string>;

export const settingsToDraft = (settings: AdminSetting[]): SettingsDraft => Object.fromEntries(settings.map((s) => [s.key, settingToText(s, s.value)]));

/**
 * The PUT body: only the settings whose text differs from the saved value, each converted. Errors are keyed by setting key.
 * Returns `changes: {}` when nothing changed.
 */
export function settingsDraftToPayload(
  settings: AdminSetting[],
  draft: SettingsDraft,
): { ok: true; changes: Record<string, number | string | boolean> } | { ok: false; errors: Record<string, string> } {
  const changes: Record<string, number | string | boolean> = {};
  const errors: Record<string, string> = {};
  for (const setting of settings) {
    const text = draft[setting.key] ?? "";
    if (text === settingToText(setting, setting.value)) continue;
    const value = textToSettingValue(setting, text);
    if (value === undefined) errors[setting.key] = settingTextError(setting);
    else changes[setting.key] = value;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, changes };
}

/** `settings.cod_limit` -> `cod_limit` for the API's 422 field names. */
export function settingFieldErrors(errors: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [field, value] of Object.entries(errors ?? {})) {
    if (Array.isArray(value) && value.length) out[field.replace(/^settings\./, "")] = String(value[0]);
  }
  return out;
}

const staff = { auth: "staff" as const };

export const adminSettings = {
  list: () => api.get<AdminSetting[]>("/admin/settings", staff),
  update: (changes: Record<string, number | string | boolean>) => api.put<AdminSetting[]>("/admin/settings", { settings: changes }, staff),
};
