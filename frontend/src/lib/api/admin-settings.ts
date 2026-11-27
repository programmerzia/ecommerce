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

export type SettingType = "money" | "int" | "string";

export interface AdminSetting {
  key: string;
  group: string;
  type: SettingType;
  description: string;
  value: Money | number | string;
  default: Money | number | string;
}

/** The one setting that is an integer on the wire but is shown as a percentage. */
export const VAT_KEY = "vat_rate_bp";

export const GROUP_LABEL: Record<string, string> = {
  store: "Store details",
  shipping: "Delivery",
  orders: "Orders and cash on delivery",
  returns: "Returns",
  tax: "Tax",
};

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
};

export const settingLabel = (s: Pick<AdminSetting, "key">): string => SETTING_LABEL[s.key] ?? s.key.replace(/_/g, " ");

const isMoney = (v: unknown): v is Money => typeof v === "object" && v !== null && "amount" in v;

/** What an input shows for a setting value. */
export function settingToText(setting: Pick<AdminSetting, "key" | "type">, value: AdminSetting["value"]): string {
  if (setting.type === "money") return isMoney(value) ? poishaToTakaText(value.amount) : "";
  if (setting.key === VAT_KEY) return bpsToPercentText(Number(value));
  return String(value ?? "");
}

/** Text -> wire value; `undefined` when the text is not valid for the type. */
export function textToSettingValue(setting: Pick<AdminSetting, "key" | "type">, text: string): number | string | undefined {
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
): { ok: true; changes: Record<string, number | string> } | { ok: false; errors: Record<string, string> } {
  const changes: Record<string, number | string> = {};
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
  update: (changes: Record<string, number | string>) => api.put<AdminSetting[]>("/admin/settings", { settings: changes }, staff),
};
