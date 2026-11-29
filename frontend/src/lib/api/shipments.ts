/**
 * Shipments: staff book a parcel by hand (manual courier) and move it through its statuses.
 * Endpoints: docs/API_CONTRACT.md §5.19. The customer sees a trimmed copy on the order (`CustomerShipment`).
 *
 * The server is the authority on every move. `SHIPMENT_MOVES` below only decides which buttons to show; it
 * mirrors backend/app/Modules/Shipping/Support/ShipmentTransitions.php and a stale screen still gets
 * INVALID_STATUS_TRANSITION from the API.
 */

import type { Language } from "@/types";
import { parseTakaToPoisha } from "./admin-catalog";
import type { BulkResult } from "./bulk";
import { api, ApiError, newIdempotencyKey, type PaginationMeta, type Paginated } from "./client";
import type { Money } from "./money";
import { classifyOrderError, type OrderFailure } from "./orders";

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

export type ShipmentStatus =
  | "pending"
  | "pickup_requested"
  | "picked_up"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "delivery_failed"
  | "returned_to_merchant"
  | "cancelled";

interface ShipmentTimes {
  booked_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  returned_at: string | null;
  cancelled_at: string | null;
}

/** The shipment on `GET /orders/{id}` and `POST /orders/track`: no staff data. */
export interface CustomerShipment extends ShipmentTimes {
  id: string;
  courier_name: string;
  consignment_id: string;
  tracking_url: string | null;
  status: ShipmentStatus;
  cod_amount: Money;
  events: { status: ShipmentStatus; occurred_at: string }[];
}

export interface AdminShipmentEvent {
  status: ShipmentStatus;
  message: string | null;
  courier_status_raw: string | null;
  occurred_at: string;
}

/** The shipment on the admin order and on every shipment endpoint. */
export interface AdminShipment extends ShipmentTimes {
  id: string;
  order?: { id: string; order_number: string; status: string };
  courier: string;
  courier_name: string;
  consignment_id: string;
  tracking_url: string | null;
  status: ShipmentStatus;
  cod_amount: Money;
  weight_grams: number | null;
  note: string | null;
  items: { order_item_id: number; quantity: number }[];
  events: AdminShipmentEvent[];
}

export interface BookShipmentInput {
  courier_name: string;
  consignment_id: string;
  tracking_url?: string;
  /** Poisha. Leave undefined to let the server use what is still due. */
  cod_amount?: number;
  weight_grams?: number;
  note?: string;
}

/** A row of `GET /admin/shipments`. */
export interface AdminShipmentRow {
  id: string;
  order: { id: string; order_number: string; status: string; customer_name: string; customer_phone: string; delivery_zone_code: string };
  courier: string;
  courier_name: string;
  consignment_id: string;
  tracking_url: string | null;
  status: ShipmentStatus;
  cod_amount: Money;
  cod_settled: boolean;
  booked_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
}

export interface AdminShipmentQuery {
  status?: string;
  courier?: string;
  zone?: string;
  dateFrom?: string;
  dateTo?: string;
  q?: string;
  codUnsettled?: boolean;
  /** `booked_at`, `status`, `cod_amount`, `delivered_at`, `consignment_id`; a leading `-` is descending. */
  sort?: string;
  page?: number;
  perPage?: number;
}

export function adminShipmentQueryParams(query: AdminShipmentQuery): Record<string, string | number | undefined> {
  const pick = (v: string | undefined) => (v && v !== "all" ? v : undefined);
  return {
    status: pick(query.status),
    courier: pick(query.courier),
    zone: pick(query.zone),
    date_from: pick(query.dateFrom),
    date_to: pick(query.dateTo),
    q: query.q?.trim() || undefined,
    cod_unsettled: query.codUnsettled ? 1 : undefined,
    ...(query.sort ? { sort: query.sort } : {}),
    page: query.page && query.page > 1 ? query.page : undefined,
    per_page: query.perPage ?? 20,
  };
}

/** The moves the bulk endpoint takes. */
export type BulkShipmentAction = "pickup-requested" | "picked-up" | "in-transit" | "out-for-delivery";
export const BULK_SHIPMENT_ACTIONS: BulkShipmentAction[] = ["pickup-requested", "picked-up", "in-transit", "out-for-delivery"];

/** The bulk moves that are legal for at least one of the selected statuses (the server still decides per item). */
export function bulkActionsFor(statuses: ShipmentStatus[]): BulkShipmentAction[] {
  return BULK_SHIPMENT_ACTIONS.filter((a) => statuses.some((s) => (SHIPMENT_TRANSITIONS[s] ?? []).includes(MOVE_TARGET[a])));
}

// ---------------------------------------------------------------------------
// Moves (pure)
// ---------------------------------------------------------------------------

/** The endpoint a status is reached through. `returned_to_merchant` is `/returned`, `cancelled` is `/cancel`. */
export type ShipmentMove = "pickup-requested" | "picked-up" | "in-transit" | "out-for-delivery" | "delivered" | "delivery-failed" | "returned" | "cancel";

/** Button order on screen. */
export const SHIPMENT_MOVE_ORDER: ShipmentMove[] = ["pickup-requested", "picked-up", "in-transit", "out-for-delivery", "delivered", "delivery-failed", "returned", "cancel"];

const MOVE_TARGET: Record<ShipmentMove, ShipmentStatus> = {
  "pickup-requested": "pickup_requested",
  "picked-up": "picked_up",
  "in-transit": "in_transit",
  "out-for-delivery": "out_for_delivery",
  delivered: "delivered",
  "delivery-failed": "delivery_failed",
  returned: "returned_to_merchant",
  cancel: "cancelled",
};

/** from -> allowed targets. Same as ShipmentTransitions::map() in the backend. */
export const SHIPMENT_TRANSITIONS: Record<ShipmentStatus, ShipmentStatus[]> = {
  pending: ["pickup_requested", "picked_up", "cancelled"],
  pickup_requested: ["picked_up", "cancelled"],
  picked_up: ["in_transit", "out_for_delivery", "delivered", "delivery_failed", "returned_to_merchant"],
  in_transit: ["out_for_delivery", "delivered", "delivery_failed", "returned_to_merchant"],
  out_for_delivery: ["delivered", "delivery_failed"],
  delivery_failed: ["out_for_delivery", "returned_to_merchant"],
  delivered: [],
  returned_to_merchant: [],
  cancelled: [],
};

export const shipmentStatusForMove = (move: ShipmentMove): ShipmentStatus => MOVE_TARGET[move];

/** The moves legal from `status`, in button order. */
export function legalShipmentMoves(status: ShipmentStatus): ShipmentMove[] {
  const allowed = SHIPMENT_TRANSITIONS[status] ?? [];
  return SHIPMENT_MOVE_ORDER.filter((move) => allowed.includes(MOVE_TARGET[move]));
}

/** Moves that move money or stock: the UI asks first. */
export const CONFIRMED_SHIPMENT_MOVES: ShipmentMove[] = ["delivered", "returned", "cancel"];

/** A shipment is live unless it was cancelled. Only a live one blocks booking another. */
export const isLiveShipment = (s: { status: ShipmentStatus }): boolean => s.status !== "cancelled";

/** Orders a parcel can be booked for (API §5.19). */
export function canBookShipment(orderStatus: string, shipments: { status: ShipmentStatus }[], can: (permission: string) => boolean): boolean {
  return can("shipments.manage") && (orderStatus === "confirmed" || orderStatus === "processing") && !shipments.some(isLiveShipment);
}

const STATUS_TEXT: Record<ShipmentStatus, { en: string; bn: string }> = {
  pending: { en: "Booked", bn: "বুক করা হয়েছে" },
  pickup_requested: { en: "Pickup requested", bn: "পিকআপের অনুরোধ" },
  picked_up: { en: "Picked up", bn: "কুরিয়ার নিয়েছে" },
  in_transit: { en: "In transit", bn: "পথে আছে" },
  out_for_delivery: { en: "Out for delivery", bn: "ডেলিভারির পথে" },
  delivered: { en: "Delivered", bn: "ডেলিভারি হয়েছে" },
  delivery_failed: { en: "Delivery failed", bn: "ডেলিভারি ব্যর্থ" },
  returned_to_merchant: { en: "Returned", bn: "ফেরত এসেছে" },
  cancelled: { en: "Cancelled", bn: "বাতিল" },
};

export function shipmentStatusLabel(status: string, language: Language): string {
  return STATUS_TEXT[status as ShipmentStatus]?.[language] ?? status.replace(/_/g, " ");
}

const MOVE_TEXT: Record<ShipmentMove, { en: string; bn: string }> = {
  "pickup-requested": { en: "Pickup requested", bn: "পিকআপ অনুরোধ" },
  "picked-up": { en: "Picked up", bn: "কুরিয়ার নিয়েছে" },
  "in-transit": { en: "In transit", bn: "পথে আছে" },
  "out-for-delivery": { en: "Out for delivery", bn: "ডেলিভারির পথে" },
  delivered: { en: "Delivered", bn: "ডেলিভারি হয়েছে" },
  "delivery-failed": { en: "Delivery failed", bn: "ডেলিভারি ব্যর্থ" },
  returned: { en: "Returned", bn: "ফেরত এসেছে" },
  cancel: { en: "Cancel shipment", bn: "শিপমেন্ট বাতিল" },
};

export const shipmentMoveLabel = (move: ShipmentMove, language: Language): string => MOVE_TEXT[move][language];

/** What a confirm dialog tells staff about the effect of a move. */
export function shipmentMoveWarning(move: ShipmentMove): string | null {
  switch (move) {
    case "delivered":
      return "Marking delivered records the parcel as handed over. A Cash on Delivery payment is marked as collected (paid), and the order completes once every parcel is settled.";
    case "returned":
      return "Marking returned puts every item back into stock and cancels a pending Cash on Delivery payment. The order completes once every parcel is settled.";
    case "cancel":
      return "Cancels this shipment (before pickup only). The order and its stock reservation stay as they are; book another parcel or cancel the order.";
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Form helpers (pure)
// ---------------------------------------------------------------------------

export const SUGGESTED_COURIERS = ["Pathao", "Steadfast", "RedX", "Paperfly", "Sundarban"];

export interface BookShipmentForm {
  courierName: string;
  consignmentId: string;
  trackingUrl: string;
  /** Empty = the server's default (what is still due). */
  codText: string;
  weightText: string;
  note: string;
}

export interface BookShipmentCheck {
  input: BookShipmentInput | null;
  errors: Partial<Record<"courier_name" | "consignment_id" | "tracking_url" | "cod_amount" | "weight_grams" | "note", string>>;
}

/** Client-side check that mirrors the API's rules; the API still validates. Empty optional fields are left out of the body. */
export function buildBookShipmentInput(form: BookShipmentForm): BookShipmentCheck {
  const errors: BookShipmentCheck["errors"] = {};
  const courier = form.courierName.trim();
  const consignment = form.consignmentId.trim();
  const url = form.trackingUrl.trim();
  const note = form.note.trim();
  const weightText = form.weightText.trim();
  const codText = form.codText.trim();

  if (courier.length < 2 || courier.length > 100) errors.courier_name = "Courier name must be 2 to 100 characters.";
  if (consignment.length < 1 || consignment.length > 100) errors.consignment_id = "Consignment id is required (up to 100 characters).";
  if (url && (!/^https?:\/\/\S+$/i.test(url) || url.length > 500)) errors.tracking_url = "Enter a full http(s) link, up to 500 characters.";
  if (note.length > 500) errors.note = "Note can be up to 500 characters.";

  let weight: number | undefined;
  if (weightText) {
    weight = /^\d+$/.test(weightText) ? Number(weightText) : NaN;
    if (!(weight >= 1 && weight <= 100000)) errors.weight_grams = "Weight is 1 to 100000 grams.";
  }

  let cod: number | undefined;
  if (codText) {
    const parsed = parseTakaToPoisha(codText);
    if (parsed === null) errors.cod_amount = "Enter an amount in taka, e.g. 1060 or 1060.50.";
    else cod = parsed;
  }

  if (Object.keys(errors).length) return { input: null, errors };
  return {
    input: {
      courier_name: courier,
      consignment_id: consignment,
      ...(url ? { tracking_url: url } : {}),
      ...(cod !== undefined ? { cod_amount: cod } : {}),
      ...(weight !== undefined ? { weight_grams: weight } : {}),
      ...(note ? { note } : {}),
    },
    errors,
  };
}

// ---------------------------------------------------------------------------
// Wrappers
// ---------------------------------------------------------------------------

const staff = { auth: "staff" as const };

export const adminShipments = {
  /** One Idempotency-Key per form: the caller keeps it and resends it when it retries the same body. */
  book: (orderId: string, input: BookShipmentInput, idempotencyKey = newIdempotencyKey()) =>
    api.post<AdminShipment>(
      `/admin/orders/${encodeURIComponent(orderId)}/shipments`,
      {
        courier_name: input.courier_name,
        consignment_id: input.consignment_id,
        ...(input.tracking_url ? { tracking_url: input.tracking_url } : {}),
        ...(input.cod_amount !== undefined ? { cod_amount: { amount: input.cod_amount, currency: "BDT" } } : {}),
        ...(input.weight_grams !== undefined ? { weight_grams: input.weight_grams } : {}),
        ...(input.note ? { note: input.note } : {}),
      },
      { ...staff, idempotencyKey },
    ),

  get: (id: string) => api.get<AdminShipment>(`/admin/shipments/${encodeURIComponent(id)}`, staff),

  /** `meta.counts` is { status: n } under the same filters except `status`, so the tabs add up. */
  list: async (query: AdminShipmentQuery = {}, signal?: AbortSignal): Promise<Paginated<AdminShipmentRow> & { counts: Record<string, number> }> => {
    const result = await api.paginated<AdminShipmentRow>("/admin/shipments", { ...staff, query: adminShipmentQueryParams(query), signal });
    const counts = (result.meta as PaginationMeta & { counts?: Record<string, number> }).counts ?? {};
    return { ...result, counts };
  },

  /** `action` is a move endpoint name (pickup-requested, picked-up, in-transit, out-for-delivery); at most 100 ids. Delivered, returned and cancel stay one by one. */
  bulk: (ids: string[], action: BulkShipmentAction, note?: string) =>
    api.post<BulkResult>("/admin/shipments/bulk", { ids, action, ...(note?.trim() ? { note: note.trim() } : {}) }, staff),

  /** Transition endpoints need no Idempotency-Key: repeating a move is a no-op on the server. */
  move: (id: string, move: ShipmentMove, note?: string) => {
    const trimmed = note?.trim();
    return api.post<AdminShipment>(`/admin/shipments/${encodeURIComponent(id)}/${move}`, trimmed ? { note: trimmed } : {}, staff);
  },
};

// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

export type ShipmentFailure = OrderFailure | { kind: "not_shippable" } | { kind: "already_exists"; shipmentId: string | null };

export function classifyShipmentError(error: unknown): ShipmentFailure {
  if (error instanceof ApiError) {
    if (error.code === "ORDER_NOT_SHIPPABLE") return { kind: "not_shippable" };
    if (error.code === "SHIPMENT_ALREADY_EXISTS") {
      const id = error.errors?.shipment_id;
      return { kind: "already_exists", shipmentId: typeof id === "string" ? id : null };
    }
  }
  return classifyOrderError(error);
}

/** Staff-facing text (the admin screens are English). */
export function shipmentFailureText(failure: ShipmentFailure): string {
  switch (failure.kind) {
    case "not_shippable":
      return "Only a confirmed or processing order can be booked for a courier. Refreshing the order.";
    case "already_exists":
      return "This order already has a live shipment. Cancel it first to book another. Refreshing the order.";
    case "invalid_transition":
      return `The parcel cannot move${failure.from && failure.to ? ` from ${failure.from.replace(/_/g, " ")} to ${failure.to.replace(/_/g, " ")}` : " there"}. It was probably updated already; showing the latest.`;
    case "forbidden":
      return "You do not have permission to manage shipments.";
    case "unauthenticated":
      return "Your session has ended. Please sign in again.";
    case "not_found":
      return "That order or shipment no longer exists.";
    case "rate_limited":
      return "Too many requests. Wait a minute and try again.";
    case "network":
      return "Could not reach the server. Check the connection and try again.";
    case "validation":
      return Object.values(failure.fields)[0] ?? "Please check the details and try again.";
    case "not_cancellable":
      return "This action is not allowed now.";
    case "other":
      return failure.message;
  }
}
