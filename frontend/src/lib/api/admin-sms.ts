/**
 * Admin SMS gateway settings. Endpoints: docs/API_CONTRACT.md §5.18a (permission `sms.configure` for all three).
 * The API token is encrypted at rest and never returned: only `has_token`. Sending a blank token keeps the stored one;
 * `clear_token: true` removes it.
 */

import { api } from "./client";

export type SmsDriver = "log" | "null" | "onecodesoft" | "ssl_wireless" | (string & {});

export interface SmsSettings {
  driver: SmsDriver;
  drivers: SmsDriver[];
  base_url: string;
  sender_id: string;
  sid: string;
  has_token: boolean;
  sending_enabled: boolean;
  daily_limit: number;
  sent_today: number;
}

export interface SmsTestResult {
  status: string;
  provider_ref: string | null;
  error: string | null;
}

export interface SmsForm {
  driver: SmsDriver;
  base_url: string;
  sender_id: string;
  sid: string;
  /** What was typed into the key field. Empty keeps the stored key. */
  api_token: string;
  clear_token: boolean;
  sending_enabled: boolean;
  /** Text so an empty box is not silently 0. */
  daily_limit: string;
}

export const DRIVER_LABEL: Record<string, string> = {
  log: "Log only (development)",
  null: "Disabled (discard messages)",
  onecodesoft: "OneCodeSoft",
  ssl_wireless: "SSL Wireless",
};
export const driverLabel = (driver: string): string => DRIVER_LABEL[driver] ?? driver;

/** Where to find the credentials, per driver. `baseUrl`/`sid` say whether those fields apply. */
export const DRIVER_HELP: Record<string, { en: string; bn: string; baseUrl: "required" | "optional" | "hidden"; sid: boolean; token: boolean }> = {
  log: { en: "Messages are written to the server log and nothing is sent. Use it while developing.", bn: "মেসেজ শুধু সার্ভার লগে লেখা হয়, কিছু পাঠানো হয় না। ডেভেলপমেন্টে ব্যবহার করুন।", baseUrl: "hidden", sid: false, token: false },
  null: { en: "Every message is discarded. OTP sign-in will not work.", bn: "সব মেসেজ বাদ যায়। OTP সাইন-ইন কাজ করবে না।", baseUrl: "hidden", sid: false, token: false },
  onecodesoft: {
    en: "In your OneCodeSoft account open Dashboard > API: copy the base URL (https://...) and the API key.",
    bn: "OneCodeSoft অ্যাকাউন্টে Dashboard > API খুলে বেস ইউআরএল (https://...) ও এপিআই কী কপি করুন।",
    baseUrl: "required",
    sid: false,
    token: true,
  },
  ssl_wireless: {
    en: "In the SSL Wireless panel copy the API token and the SID (your approved sender id). The base URL is optional: leave it empty for the default.",
    bn: "SSL Wireless প্যানেল থেকে এপিআই টোকেন ও SID (অনুমোদিত সেন্ডার আইডি) কপি করুন। বেস ইউআরএল ঐচ্ছিক, ফাঁকা রাখলে ডিফল্ট ব্যবহৃত হবে।",
    baseUrl: "optional",
    sid: true,
    token: true,
  },
};

export const driverHelp = (driver: string) => DRIVER_HELP[driver] ?? { en: "", bn: "", baseUrl: "optional" as const, sid: true, token: true };

export const smsToForm = (s: SmsSettings): SmsForm => ({
  driver: s.driver,
  base_url: s.base_url ?? "",
  sender_id: s.sender_id ?? "",
  sid: s.sid ?? "",
  api_token: "",
  clear_token: false,
  sending_enabled: s.sending_enabled,
  daily_limit: String(s.daily_limit ?? 0),
});

/** Client-side checks that mirror the API's, keyed by field. */
export function validateSmsForm(form: SmsForm): Record<string, string> {
  const errors: Record<string, string> = {};
  const help = driverHelp(form.driver);
  const url = form.base_url.trim();
  if (help.baseUrl === "required" && !url) errors.base_url = "The base URL is required for this provider.";
  else if (url && !/^https:\/\/\S+$/i.test(url)) errors.base_url = "Use a full https:// address.";
  if (form.sender_id.trim().length > 30) errors.sender_id = "At most 30 characters.";
  if (!/^\d{1,7}$/.test(form.daily_limit.trim())) errors.daily_limit = "Enter a whole number, 0 for no limit.";
  else if (Number(form.daily_limit) > 1000000) errors.daily_limit = "At most 1,000,000.";
  return errors;
}

/**
 * The PUT body. Fields that do not apply to the chosen driver are not sent (they keep what was saved), the token is sent only when
 * typed, and `clear_token` only when ticked (and nothing typed).
 */
export function smsFormToPayload(form: SmsForm): Record<string, unknown> {
  const help = driverHelp(form.driver);
  const body: Record<string, unknown> = {
    driver: form.driver,
    sender_id: form.sender_id.trim(),
    sending_enabled: form.sending_enabled,
    daily_limit: Number(form.daily_limit.trim()),
  };
  if (help.baseUrl !== "hidden") body.base_url = form.base_url.trim();
  if (help.sid) body.sid = form.sid.trim();
  if (help.token) {
    const token = form.api_token.trim();
    if (token) body.api_token = token;
    else if (form.clear_token) body.clear_token = true;
  }
  return body;
}

/** "42 of 500 today" / "42 today (no limit)". */
export function sentTodayText(sent: number, limit: number, language: "en" | "bn" = "en"): string {
  if (language === "bn") return limit > 0 ? `আজ ${sent} / ${limit}` : `আজ ${sent} (সীমা নেই)`;
  return limit > 0 ? `${sent} of ${limit} today` : `${sent} today (no limit)`;
}

const staff = { auth: "staff" as const };

export const adminSms = {
  get: () => api.get<SmsSettings>("/admin/sms-settings", staff),
  update: (body: Record<string, unknown>) => api.put<SmsSettings>("/admin/sms-settings", body, staff),
  test: (phone: string, message?: string) => api.post<SmsTestResult>("/admin/sms-settings/test", { phone, ...(message?.trim() ? { message: message.trim() } : {}) }, staff),
};
