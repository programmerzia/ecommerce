/**
 * Cart and wishlist wrappers. Endpoints: docs/API_CONTRACT.md §5.14, §5.15.
 *
 * The API response IS the cart: it carries repriced lines, subtotal, discount and total. Nothing here
 * computes a price. The pure helpers below only read flags the server sent (buyable, notices, labels).
 */

import type { Language } from "@/types";
import { api, tokenStore } from "./client";
import { formatMoney, type Money } from "./money";
import type { ApiProductCard } from "./catalog";

// ---------------------------------------------------------------------------
// Guest token
// ---------------------------------------------------------------------------

export const GUEST_TOKEN_KEY = "bd_ecom_guest_token";
const GUEST_TOKEN_BYTES = 32;

/** base64url of the bytes: 32 bytes give 43 characters from A-Za-z0-9_-, inside the API's 32..128 window. */
export function encodeGuestToken(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Same pattern the API validates (CartOwner::TOKEN_PATTERN). */
export const isValidGuestToken = (token: string): boolean => /^[A-Za-z0-9_-]{32,128}$/.test(token);

export function generateGuestToken(): string {
  return encodeGuestToken(crypto.getRandomValues(new Uint8Array(GUEST_TOKEN_BYTES)));
}

/** The guest cart key. Created on the first cart write, kept in the browser, dropped once the cart is merged after sign-in. */
export const guestToken = {
  get(): string | null {
    if (typeof window === "undefined") return null;
    try {
      const stored = window.localStorage.getItem(GUEST_TOKEN_KEY);
      return stored && isValidGuestToken(stored) ? stored : null;
    } catch {
      return null;
    }
  },
  /** Existing token, or a new one that is stored. When storage is unavailable the token lasts until reload. */
  getOrCreate(): string {
    const existing = guestToken.get();
    if (existing) return existing;
    const created = generateGuestToken();
    try {
      window.localStorage.setItem(GUEST_TOKEN_KEY, created);
    } catch {
      memoryToken = created;
    }
    return memoryToken ?? created;
  },
  clear(): void {
    memoryToken = null;
    try {
      window.localStorage.removeItem(GUEST_TOKEN_KEY);
    } catch {
      // ignore
    }
  },
};
let memoryToken: string | null = null;

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

export interface ApiCartItem {
  id: number;
  variant_id: number;
  product_id: number;
  product_slug: string;
  sku: string;
  name_en: string;
  name_bn: string;
  variant_label_en: string;
  variant_label_bn: string;
  image: string | null;
  thumbnail_url: string | null;
  quantity: number;
  requested_quantity: number;
  max_quantity: number;
  in_stock: boolean;
  unit_price: Money;
  previous_unit_price: Money | null;
  line_total: Money;
  price_changed: boolean;
  quantity_adjusted: boolean;
}

export interface ApiCartCoupon {
  code: string;
  valid: boolean;
  /** A COUPON_* code when `valid` is false (docs/API_CONTRACT.md §4). */
  error_code: string | null;
  discount: Money;
  message: string | null;
  /** The coupon waives the delivery charge (checkout applies it). */
  free_delivery: boolean;
}

export interface ApiCartNotice {
  code: "ITEM_REMOVED" | string;
  variant_id: number;
  name_en: string | null;
  name_bn: string | null;
  reason: string;
}

export interface ApiCart {
  items: ApiCartItem[];
  coupon: ApiCartCoupon | null;
  subtotal: Money;
  discount_total: Money;
  total: Money;
  item_count: number;
  notices: ApiCartNotice[];
}

export const EMPTY_MONEY: Money = { amount: 0, currency: "BDT" };

// ---------------------------------------------------------------------------
// Reading the cart (flags only, no arithmetic)
// ---------------------------------------------------------------------------

/** A line that counts for something: in stock with a quantity. Sold-out lines stay visible but disabled. */
export const isBuyable = (item: Pick<ApiCartItem, "in_stock" | "quantity">): boolean => item.in_stock && item.quantity > 0;

export const itemName = (item: Pick<ApiCartItem, "name_en" | "name_bn">, language: Language): string =>
  language === "bn" && item.name_bn ? item.name_bn : item.name_en;

/** "Midnight Black"; empty for a product without options. */
export const itemVariantLabel = (item: Pick<ApiCartItem, "variant_label_en" | "variant_label_bn">, language: Language): string =>
  (language === "bn" && item.variant_label_bn ? item.variant_label_bn : item.variant_label_en) || "";

export const cartItemImage = (item: Pick<ApiCartItem, "image" | "thumbnail_url">): string =>
  item.thumbnail_url ?? item.image ?? "/placeholder-product.svg";

/** The line a stepper on a product card controls: the cart line of that variant. */
export const lineForVariant = (cart: Pick<ApiCart, "items"> | null, variantId: number): ApiCartItem | undefined =>
  cart?.items.find((i) => i.variant_id === variantId);

/** Lines whose quantity or price moved since the shopper last saw them, from the flags the API set. */
export type LineNotice =
  | { kind: "sold_out" }
  | { kind: "quantity_adjusted"; available: number; requested: number }
  | { kind: "price_changed"; previous: Money; current: Money };

export function lineNotices(item: ApiCartItem): LineNotice[] {
  const notices: LineNotice[] = [];
  if (!item.in_stock || item.quantity === 0) notices.push({ kind: "sold_out" });
  else if (item.quantity_adjusted) notices.push({ kind: "quantity_adjusted", available: item.quantity, requested: item.requested_quantity });
  if (item.price_changed && item.previous_unit_price) {
    notices.push({ kind: "price_changed", previous: item.previous_unit_price, current: item.unit_price });
  }
  return notices;
}

export function lineNoticeText(notice: LineNotice, language: Language): string {
  const bn = language === "bn";
  switch (notice.kind) {
    case "sold_out":
      return bn ? "স্টক শেষ। এটি মোট থেকে বাদ আছে।" : "Sold out. This item is not counted in your total.";
    case "quantity_adjusted":
      return bn
        ? `মাত্র ${notice.available}টি আছে (আপনি চেয়েছিলেন ${notice.requested}টি)।`
        : `Only ${notice.available} available (you asked for ${notice.requested}).`;
    case "price_changed":
      return bn
        ? `দাম বদলেছে: ${formatMoney(notice.previous, language)} থেকে ${formatMoney(notice.current, language)}`
        : `Price changed from ${formatMoney(notice.previous, language)} to ${formatMoney(notice.current, language)}`;
  }
}

/** One-time notice for a line the API deleted because it can no longer be bought. */
export function removedNoticeText(notice: ApiCartNotice, language: Language): string {
  const name = (language === "bn" && notice.name_bn ? notice.name_bn : notice.name_en) ?? "";
  if (language === "bn") {
    return name ? `"${name}" আর পাওয়া যাচ্ছে না, তাই কার্ট থেকে সরানো হয়েছে।` : "একটি পণ্য আর পাওয়া যাচ্ছে না, তাই কার্ট থেকে সরানো হয়েছে।";
  }
  return name ? `"${name}" is no longer available and was removed from your cart.` : "An item is no longer available and was removed from your cart.";
}

// ---------------------------------------------------------------------------
// Wrappers
// ---------------------------------------------------------------------------

/** Customer Bearer token when signed in, else the guest token (sent in addition: the API ignores it for customers except on merge). */
function owner(createGuest: boolean) {
  const token = tokenStore.get("customer") ? undefined : createGuest ? guestToken.getOrCreate() : guestToken.get() ?? undefined;
  return { auth: "customer" as const, guestToken: token };
}

export const cartApi = {
  get: () => api.get<ApiCart>("/cart", owner(false)),

  add: (variantId: number, quantity: number) => api.post<ApiCart>("/cart/items", { variant_id: variantId, quantity }, owner(true)),

  setQuantity: (lineId: number, quantity: number) => api.put<ApiCart>(`/cart/items/${lineId}`, { quantity }, owner(true)),

  remove: (lineId: number) => api.delete<ApiCart>(`/cart/items/${lineId}`, owner(true)),

  clear: () => api.delete<ApiCart>("/cart", owner(true)),

  applyCoupon: (code: string) => api.post<ApiCart>("/cart/coupon", { code }, owner(true)),

  removeCoupon: () => api.delete<ApiCart>("/cart/coupon", owner(true)),

  /** Right after sign-in: folds the guest cart into the customer's. The caller drops the guest token afterwards. */
  merge: (token: string) => api.post<ApiCart>("/cart/merge", undefined, { auth: "customer", guestToken: token }),
};

// ---------------------------------------------------------------------------
// Wishlist
// ---------------------------------------------------------------------------

export interface ApiWishlistItem {
  product_id: number;
  added_at: string;
  product: ApiProductCard;
}

export interface ApiWishlist {
  items: ApiWishlistItem[];
  count: number;
}

export const wishlistApi = {
  list: () => api.get<ApiWishlist>("/wishlist", { auth: "customer" }),
  add: (productId: number) => api.post<ApiWishlist>("/wishlist/items", { product_id: productId }, { auth: "customer" }),
  remove: (productId: number) => api.delete<ApiWishlist>(`/wishlist/items/${productId}`, { auth: "customer" }),
};

/** Local wishlist of a guest: product ids as strings under the mockup's storage key. Synced to the server on sign-in. */
export function parseLocalWishlist(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.map(String).filter((id) => /^\d+$/.test(id)))];
  } catch {
    return [];
  }
}
