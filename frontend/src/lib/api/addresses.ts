/**
 * Saved addresses and signed-in devices. Endpoints: docs/API_CONTRACT.md §5.40 (FND-04, FND-07). Ids are ULIDs; session ids are numbers.
 */

import type { Language } from "@/types";
import { api, ApiError } from "./client";

export type AddressLabel = "home" | "office" | "other";
export const ADDRESS_LABELS: { code: AddressLabel; en: string; bn: string }[] = [
  { code: "home", en: "Home", bn: "বাসা" },
  { code: "office", en: "Office", bn: "অফিস" },
  { code: "other", en: "Other", bn: "অন্যান্য" },
];
export const ADDRESS_LIMIT = 10;

interface Place {
  id: number;
  name_en: string | null;
  name_bn: string | null;
}

export interface SavedAddress {
  id: string;
  label: AddressLabel;
  recipient_name: string;
  phone: string;
  division: Place;
  district: Place;
  upazila: Place;
  address_line: string;
  landmark: string | null;
  is_default: boolean;
  /** False when the area was switched off after the address was saved. */
  serviceable: boolean;
  delivery_zone: { code: string; name_en: string; name_bn: string } | null;
  created_at: string;
}

/** What the address form edits. Ids come from the cascading selects. */
export interface AddressForm {
  label: AddressLabel;
  recipientName: string;
  phone: string;
  divisionId: number | null;
  districtId: number | null;
  upazilaId: number | null;
  addressLine: string;
  landmark: string;
  isDefault: boolean;
}

export const emptyAddressForm = (defaults: { name?: string; phone?: string } = {}): AddressForm => ({
  label: "home",
  recipientName: defaults.name ?? "",
  phone: defaults.phone ?? "",
  divisionId: null,
  districtId: null,
  upazilaId: null,
  addressLine: "",
  landmark: "",
  isDefault: false,
});

export const savedToForm = (a: SavedAddress): AddressForm => ({
  label: a.label,
  recipientName: a.recipient_name,
  phone: a.phone,
  divisionId: a.division.id,
  districtId: a.district.id,
  upazilaId: a.upazila.id,
  addressLine: a.address_line,
  landmark: a.landmark ?? "",
  isDefault: a.is_default,
});

export type AddressFormResult = { ok: true; payload: Record<string, unknown> } | { ok: false; errors: Record<string, string> };

const BD_MOBILE = /^(?:\+?88)?01[3-9]\d{8}$/;

/** The request body for POST/PUT /addresses, or the field errors to show. A blank landmark is sent as null. */
export function addressFormToPayload(form: AddressForm, language: Language = "en"): AddressFormResult {
  const bn = language === "bn";
  const errors: Record<string, string> = {};
  const recipient = form.recipientName.trim();
  const phone = form.phone.trim().replace(/[\s-]/g, "");
  const line = form.addressLine.trim();
  if (!recipient) errors.recipient_name = bn ? "প্রাপকের নাম লিখুন।" : "Enter the recipient's name.";
  if (!BD_MOBILE.test(phone)) errors.phone = bn ? "সঠিক মোবাইল নম্বর দিন, যেমন 01712345678।" : "Enter a valid mobile number, e.g. 01712345678.";
  if (form.divisionId === null || form.districtId === null || form.upazilaId === null) errors.upazila_id = bn ? "বিভাগ, জেলা ও উপজেলা বেছে নিন।" : "Choose the division, district and upazila.";
  if (line.length < 5) errors.address_line = bn ? "বাড়ি, রোড ও এলাকা লিখুন।" : "Enter the house, road and area.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    payload: {
      label: form.label,
      recipient_name: recipient,
      phone,
      division_id: form.divisionId,
      district_id: form.districtId,
      upazila_id: form.upazilaId,
      address_line: line,
      landmark: form.landmark.trim() || null,
      is_default: form.isDefault,
    },
  };
}

export const savedPlaceName = (p: Place | null | undefined, language: Language): string => (p ? (language === "bn" ? p.name_bn || p.name_en : p.name_en || p.name_bn) ?? "" : "");

/** "Dhanmondi, Dhaka, Dhaka": an area switched off has no names and reads as an empty string. */
export const addressArea = (a: SavedAddress, language: Language): string =>
  [a.upazila, a.district, a.division].map((p) => savedPlaceName(p, language)).filter(Boolean).join(", ");

export const addressLabelText = (label: AddressLabel, language: Language): string => {
  const found = ADDRESS_LABELS.find((l) => l.code === label);
  return found ? (language === "bn" ? found.bn : found.en) : label;
};

/** Default first, then the rest as the API sent them. Used after local changes so the list needs no reload. */
export const sortAddresses = (list: SavedAddress[]): SavedAddress[] => [...list].sort((a, b) => Number(b.is_default) - Number(a.is_default));

/** The address to preselect at checkout: the default among those we can deliver to, else the first deliverable, else none. */
export function pickCheckoutAddress(list: SavedAddress[]): SavedAddress | null {
  const usable = list.filter((a) => a.serviceable);
  return usable.find((a) => a.is_default) ?? usable[0] ?? null;
}

/**
 * Whether an address typed at checkout is already saved: same area, same street text and phone. Used to hide "save this
 * address" when it would only create a duplicate.
 */
export function isAlreadySaved(list: SavedAddress[], candidate: { upazilaId: number | null; addressLine: string; phone: string }): boolean {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const phone = candidate.phone.replace(/\D/g, "").slice(-10);
  return list.some((a) => a.upazila.id === candidate.upazilaId && norm(a.address_line) === norm(candidate.addressLine) && a.phone.replace(/\D/g, "").slice(-10) === phone);
}

export type AddressFailure = "limit_reached" | "not_serviceable" | "validation" | "other";

export function classifyAddressError(e: unknown): AddressFailure {
  if (!(e instanceof ApiError)) return "other";
  if (e.code === "ADDRESS_LIMIT_REACHED") return "limit_reached";
  if (e.code === "LOCATION_NOT_SERVICEABLE") return "not_serviceable";
  if (e.code === "VALIDATION_FAILED") return "validation";
  return "other";
}

export function addressFailureText(kind: AddressFailure, language: Language): string | null {
  const bn = language === "bn";
  if (kind === "limit_reached") return bn ? `সর্বোচ্চ ${ADDRESS_LIMIT}টি ঠিকানা রাখা যায়। নতুন যোগ করতে একটি মুছুন।` : `You can keep up to ${ADDRESS_LIMIT} addresses. Delete one to add another.`;
  if (kind === "not_serviceable") return bn ? "এই এলাকায় আমরা এখন ডেলিভারি দিই না।" : "We do not deliver to this area right now.";
  return null;
}

const customer = { auth: "customer" as const };

export const addressesApi = {
  list: (signal?: AbortSignal) => api.get<SavedAddress[]>("/addresses", { ...customer, signal }),
  create: (payload: Record<string, unknown>) => api.post<SavedAddress>("/addresses", payload, customer),
  update: (id: string, payload: Record<string, unknown>) => api.put<SavedAddress>(`/addresses/${encodeURIComponent(id)}`, payload, customer),
  remove: (id: string) => api.delete<unknown>(`/addresses/${encodeURIComponent(id)}`, customer),
  makeDefault: (id: string) => api.post<SavedAddress>(`/addresses/${encodeURIComponent(id)}/default`, undefined, customer),
};

// ---------------------------------------------------------------------------
// Signed-in devices
// ---------------------------------------------------------------------------

export interface DeviceSession {
  id: number;
  device: string | null;
  created_at: string;
  last_used_at: string | null;
  expires_at: string | null;
  current: boolean;
}

/** A readable device name: the stored name, else a neutral label. */
export const deviceLabel = (s: Pick<DeviceSession, "device">, language: Language): string => s.device?.trim() || (language === "bn" ? "অজানা ডিভাইস" : "Unknown device");

/** How many sessions "sign out other devices" would end. */
export const otherSessionCount = (list: DeviceSession[]): number => list.filter((s) => !s.current).length;

export const sessionsApi = {
  list: (signal?: AbortSignal) => api.get<DeviceSession[]>("/auth/sessions", { ...customer, signal }),
  revoke: (id: number) => api.delete<unknown>(`/auth/sessions/${id}`, customer),
  revokeOthers: () => api.post<{ revoked: number }>("/auth/sessions/revoke-others", undefined, customer),
};
