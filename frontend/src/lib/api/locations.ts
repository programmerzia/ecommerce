/** Address cascade and delivery pricing. Endpoints: docs/API_CONTRACT.md §5.2. */

import { api } from "./client";
import type { Money } from "./money";

export interface ApiLocation {
  id: number;
  name_en: string;
  name_bn: string;
  division_id?: number;
  district_id?: number;
  /** Upazilas only: "upazila" or "thana" (metropolitan). */
  type?: "upazila" | "thana";
}

export type DeliveryZoneCode = "inside_dhaka" | "dhaka_suburbs" | "outside_dhaka";

export interface DeliveryQuote {
  zone: { code: DeliveryZoneCode; name_en: string; name_bn: string };
  delivery_charge: Money;
  eta_days: { min: number; max: number };
  cod_available: boolean;
}

export interface DeliveryZone {
  id: number;
  code: DeliveryZoneCode;
  name_en: string;
  name_bn: string;
  base_fee: Money;
  eta_days: { min: number; max: number };
  cod_available: boolean;
  is_active: boolean;
}

// Location lists change a few times a year: let Next cache them for a day when called from a Server Component.
const cached = { next: { revalidate: 86400 } };

export const locations = {
  divisions: () => api.get<ApiLocation[]>("/locations/divisions", cached),
  districts: (divisionId: number) => api.get<ApiLocation[]>("/locations/districts", { ...cached, query: { division_id: divisionId } }),
  upazilas: (districtId: number) => api.get<ApiLocation[]>("/locations/upazilas", { ...cached, query: { district_id: districtId } }),

  /** Active delivery zones with their names: the source of zone labels and the admin zone filter. */
  zones: () => api.get<DeliveryZone[]>("/delivery/zones", cached),

  /** Throws ApiError LOCATION_NOT_SERVICEABLE when we do not deliver to the area. */
  calculateDelivery: (upazilaId: number) => api.post<DeliveryQuote>("/delivery/calculate", { upazila_id: upazilaId }),
};

/** Every district, name order, for admin filters. One call per division (eight), cached by Next for a day. */
export async function loadAllDistricts(): Promise<ApiLocation[]> {
  const divisions = await locations.divisions();
  const lists = await Promise.all(divisions.map((d) => locations.districts(d.id)));
  return lists.flat().sort((a, b) => a.name_en.localeCompare(b.name_en));
}

/** Courier codes the admin filters offer. Only manual booking exists today (SHP-05 adds API couriers). */
export const COURIER_FILTER_OPTIONS: { value: string; label: { en: string; bn: string } }[] = [{ value: "manual", label: { en: "Manual booking", bn: "ম্যানুয়াল বুকিং" } }];
