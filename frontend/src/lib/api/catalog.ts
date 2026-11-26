/**
 * Catalogue: categories, brands, the public product list (with facets), search suggestions
 * and the product detail. Endpoints: docs/API_CONTRACT.md §5.6, §5.7, §5.12.
 *
 * Two kinds of code live here:
 *  - typed wrappers (`catalog.*`), the only place that calls these endpoints;
 *  - pure helpers: URL query <-> API query mapping, variant selection from the attribute
 *    matrix, gallery selection, and the mappers that adapt API products to the mock-era
 *    `Product` type that the cart, wishlist and admin screens still consume (FE-05..FE-11
 *    remove them one by one).
 *
 * Money stays `{ amount, currency }` in poisha. Nothing here computes a price.
 */

import type { Language, Product, ProductVariant } from "@/types";
import { api, type PaginationMeta } from "./client";
import { poishaToTaka, type Money } from "./money";

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

export interface ApiNamed {
  slug: string;
  name_en: string;
  name_bn: string;
}

export interface ApiRating {
  /** The one non-money decimal in the API. */
  average: number;
  count: number;
}

export interface ApiProductCard {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  brand: ApiNamed | null;
  category: ApiNamed | null;
  image: string | null;
  thumbnail_url: string | null;
  /** The variant the price belongs to (the cheapest active one): add-to-cart from a card. */
  variant_id: number;
  regular_price: Money;
  selling_price: Money;
  /** Dearest active variant; larger than `selling_price` means "from" pricing. */
  max_price: Money;
  discount_percent: number;
  in_stock: boolean;
  is_featured: boolean;
  rating: ApiRating;
  /** null until the flash-sale module exists. */
  flash_sale: unknown | null;
}

export interface ApiFacetBrand {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  count: number;
}

export interface ApiFacetAttributeValue {
  id: number;
  value_en: string;
  value_bn: string;
  swatch_hex?: string | null;
  count: number;
}

export interface ApiFacetAttribute {
  code: string;
  name_en: string;
  name_bn: string;
  display_type: string;
  values: ApiFacetAttributeValue[];
}

export interface ApiFacetCategory {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  count: number;
}

export interface ApiFacets {
  brands: ApiFacetBrand[];
  price: { min: Money | null; max: Money | null };
  attributes: ApiFacetAttribute[];
  categories: ApiFacetCategory[];
}

export interface ApiProductList {
  items: ApiProductCard[];
  meta: PaginationMeta;
  facets: ApiFacets;
}

export interface ApiCategoryNode {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  image_url: string | null;
  sort_order: number;
  children: ApiCategoryNode[];
}

export interface ApiCategoryDetail {
  id: number;
  parent_id: number | null;
  slug: string;
  name_en: string;
  name_bn: string;
  image_url: string | null;
  banner_url: string | null;
  breadcrumb: ApiBreadcrumbItem[];
  children: ApiCategoryNode[];
}

export interface ApiBrand {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  logo_url: string | null;
  is_active: boolean;
}

export interface ApiSuggestion {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  thumbnail_url: string | null;
  selling_price: Money;
  max_price: Money;
}

export interface ApiSuggestCategory {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
}

export interface ApiSuggestResult {
  products: ApiSuggestion[];
  categories: ApiSuggestCategory[];
}

export interface ApiAttributeValue {
  id: number;
  value_en: string;
  value_bn: string;
  swatch_hex?: string | null;
}

export interface ApiAttribute {
  id: number;
  code: string;
  name_en: string;
  name_bn: string;
  display_type: string;
  values: ApiAttributeValue[];
}

export interface ApiVariant {
  id: number;
  sku: string;
  regular_price: Money;
  selling_price: Money;
  discount_percent: number;
  is_default: boolean;
  is_active: boolean;
  attribute_value_ids: number[];
  availability: { in_stock: boolean; quantity: number | null };
}

export interface ApiProductImage {
  id: number;
  variant_id: number | null;
  path: string;
  url: string;
  thumbnail_url: string | null;
  alt_en: string | null;
  alt_bn: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface ApiBreadcrumbItem {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
}

export interface ApiProductDetail {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  short_description_en: string | null;
  short_description_bn: string | null;
  description_en: string | null;
  description_bn: string | null;
  is_featured: boolean;
  cod_allowed: boolean;
  weight_grams: number | null;
  min_price: Money;
  max_price: Money;
  rating: ApiRating;
  published_at: string | null;
  meta_title: string | null;
  meta_description: string | null;
  brand: (ApiNamed & { id: number }) | null;
  category: (ApiNamed & { id: number }) | null;
  breadcrumb: ApiBreadcrumbItem[];
  attributes: ApiAttribute[];
  variants: ApiVariant[];
  images: ApiProductImage[];
}

// ---------------------------------------------------------------------------
// URL / API query mapping
// ---------------------------------------------------------------------------

export const CATALOG_SORTS = ["popular", "newest", "price_asc", "price_desc", "rating", "best_selling"] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

export const DEFAULT_PAGE_SIZE = 20;

/** Filters, sort and page of a listing. The page URL uses the API's own parameter names. */
export interface CatalogQuery {
  q?: string;
  category?: string;
  brands: string[];
  /** Integer poisha. */
  minPrice?: number;
  maxPrice?: number;
  onSale?: boolean;
  featured?: boolean;
  inStock?: boolean;
  rating?: number;
  /** attribute code -> value_en list, e.g. { color: ["Red", "Blue"] } */
  attrs: Record<string, string[]>;
  sort?: CatalogSort;
  page?: number;
  perPage?: number;
}

type RawParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
const csv = (v: string | undefined): string[] => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const posInt = (v: string | undefined): number | undefined => {
  if (v === undefined || !/^\d+$/.test(v)) return undefined;
  return Number(v);
};
const flag = (v: string | undefined): boolean | undefined => (v === "1" || v === "true" ? true : undefined);

/**
 * Reads a page's search params (Next `searchParams`, or `Object.fromEntries(URLSearchParams)`)
 * into a query. Unknown or malformed values are dropped, never forwarded.
 */
export function parseCatalogQuery(params: RawParams): CatalogQuery {
  const attrs: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(params)) {
    const m = /^attr\[([a-z0-9_-]+)\]$/i.exec(key);
    if (!m) continue;
    const values = csv(first(value));
    if (values.length) attrs[m[1]] = values;
  }

  const sort = first(params.sort);
  const rating = Number(first(params.rating));
  const page = posInt(first(params.page));

  return {
    q: first(params.q)?.trim().slice(0, 100) || undefined,
    category: first(params.category) || undefined,
    brands: csv(first(params.brand)),
    minPrice: posInt(first(params.min_price)),
    maxPrice: posInt(first(params.max_price)),
    onSale: flag(first(params.on_sale)),
    featured: flag(first(params.featured)),
    inStock: flag(first(params.in_stock)),
    rating: Number.isFinite(rating) && first(params.rating) !== undefined && rating > 0 && rating <= 5 ? rating : undefined,
    attrs,
    sort: (CATALOG_SORTS as readonly string[]).includes(sort ?? "") ? (sort as CatalogSort) : undefined,
    page: page && page > 1 ? page : undefined,
  };
}

/** The query string the API receives. `attr[code]` and comma lists exactly as in the contract. */
export function toApiQuery(q: CatalogQuery): Record<string, string | number | boolean | undefined> {
  const out: Record<string, string | number | boolean | undefined> = {
    q: q.q,
    category: q.category,
    brand: q.brands.length ? q.brands.join(",") : undefined,
    min_price: q.minPrice,
    max_price: q.maxPrice,
    on_sale: q.onSale ? 1 : undefined,
    featured: q.featured ? 1 : undefined,
    in_stock: q.inStock ? 1 : undefined,
    rating: q.rating,
    sort: q.sort,
    page: q.page,
    per_page: q.perPage ?? DEFAULT_PAGE_SIZE,
  };
  for (const [code, values] of Object.entries(q.attrs)) {
    if (values.length) out[`attr[${code}]`] = values.join(",");
  }
  return out;
}

/**
 * The browser URL query (no leading "?") for a listing: same names as the API, defaults omitted,
 * stable order so equal queries give equal strings (used as a cache and Suspense key).
 */
export function toSearchString(q: CatalogQuery): string {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.category) p.set("category", q.category);
  if (q.brands.length) p.set("brand", q.brands.join(","));
  if (q.minPrice !== undefined) p.set("min_price", String(q.minPrice));
  if (q.maxPrice !== undefined) p.set("max_price", String(q.maxPrice));
  if (q.onSale) p.set("on_sale", "1");
  if (q.featured) p.set("featured", "1");
  if (q.inStock) p.set("in_stock", "1");
  if (q.rating !== undefined) p.set("rating", String(q.rating));
  for (const code of Object.keys(q.attrs).sort()) {
    if (q.attrs[code].length) p.set(`attr[${code}]`, q.attrs[code].join(","));
  }
  if (q.sort && q.sort !== "popular") p.set("sort", q.sort);
  if (q.page && q.page > 1) p.set("page", String(q.page));
  return p.toString();
}

/** Toggle one value of a multi-value filter (brand, attribute value), resetting the page. */
export function toggleInList(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

// ---------------------------------------------------------------------------
// Wrappers
// ---------------------------------------------------------------------------

/** Catalogue pages are cacheable: Next serves them for this long before refetching (docs/FRONTEND_INTEGRATION.md §4). */
export const CATALOG_REVALIDATE_SECONDS = 60;
const cached = { next: { revalidate: CATALOG_REVALIDATE_SECONDS } };

export const catalog = {
  categories: () => api.get<ApiCategoryNode[]>("/categories", cached),

  /** 404 NOT_FOUND ApiError when the category (or an ancestor) is unknown or inactive. */
  category: (slug: string) => api.get<ApiCategoryDetail>(`/categories/${encodeURIComponent(slug)}`, cached),

  brands: (perPage = 12) => api.paginated<ApiBrand>("/brands", { ...cached, query: { per_page: perPage } }),

  products: (query: CatalogQuery) =>
    api.paginatedWithExtra<ApiProductCard, { facets: ApiFacets }>("/products", { ...cached, query: toApiQuery(query) }).then(
      ({ items, meta, extra }): ApiProductList => ({ items, meta, facets: extra.facets }),
    ),

  /** 404 NOT_FOUND ApiError for an unknown, inactive or variant-less product. */
  product: (slug: string, options: { fresh?: boolean; signal?: AbortSignal } = {}) =>
    api.get<ApiProductDetail>(`/products/${encodeURIComponent(slug)}`, options.fresh ? { signal: options.signal } : cached),

  /** Search-box suggestions. Needs 2 to 100 characters; not cached (typing is personal and fast-changing). */
  suggest: (q: string, signal?: AbortSignal) => api.get<ApiSuggestResult>("/products/search/suggest", { query: { q }, signal }),
};

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

export const PLACEHOLDER_IMAGE = "/placeholder-product.svg";

export const localized = <T extends { name_en: string; name_bn: string }>(item: T, language: Language): string =>
  language === "bn" && item.name_bn ? item.name_bn : item.name_en;

export const cardImage = (card: Pick<ApiProductCard, "image" | "thumbnail_url">): string =>
  card.image ?? card.thumbnail_url ?? PLACEHOLDER_IMAGE;

/** "From" pricing: the card's price is the cheapest variant and a dearer one exists. */
export const hasPriceRange = (card: Pick<ApiProductCard, "selling_price" | "max_price">): boolean =>
  card.max_price.amount > card.selling_price.amount;

/**
 * Difference between the two prices the API sent, for the "Save ৳X" line. This is the only
 * derived money figure the UI shows; it is a subtraction of two server prices, never a price.
 */
export const savingsOf = (regular: Money, selling: Money): Money | null =>
  regular.amount > selling.amount ? { amount: regular.amount - selling.amount, currency: "BDT" } : null;

/** Product-page gallery: the selected variant's own photos first, then the shared ones. */
export function galleryImages(detail: Pick<ApiProductDetail, "images">, variantId: number | null): string[] {
  const sorted = [...detail.images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
  const own = sorted.filter((i) => variantId !== null && i.variant_id === variantId);
  const shared = sorted.filter((i) => i.variant_id === null);
  const urls = [...own, ...shared].map((i) => i.url);
  return urls.length ? urls : [PLACEHOLDER_IMAGE];
}

// ---------------------------------------------------------------------------
// Variant selection from the attribute matrix
// ---------------------------------------------------------------------------

/** attribute id -> chosen value id */
export type VariantSelection = Record<number, number>;

export const liveVariants = (detail: Pick<ApiProductDetail, "variants">): ApiVariant[] => detail.variants.filter((v) => v.is_active);

export function defaultVariant(detail: Pick<ApiProductDetail, "variants">): ApiVariant | undefined {
  const live = liveVariants(detail);
  return live.find((v) => v.is_default) ?? live[0];
}

export function selectionOf(detail: Pick<ApiProductDetail, "attributes">, variant: ApiVariant): VariantSelection {
  const selection: VariantSelection = {};
  for (const attribute of detail.attributes) {
    const value = attribute.values.find((v) => variant.attribute_value_ids.includes(v.id));
    if (value) selection[attribute.id] = value.id;
  }
  return selection;
}

/**
 * The variant to show after the shopper picks `valueId` of `attributeId`. The exact combination
 * when one exists; otherwise the live variant holding that value that agrees with the most of the
 * other current choices (so choosing "Red" while on "Blue / XL" lands on the closest red one).
 */
export function selectOption(
  detail: Pick<ApiProductDetail, "attributes" | "variants">,
  current: VariantSelection,
  attributeId: number,
  valueId: number,
): ApiVariant | undefined {
  const wanted = { ...current, [attributeId]: valueId };
  const wantedIds = Object.values(wanted);
  const candidates = liveVariants(detail).filter((v) => v.attribute_value_ids.includes(valueId));

  const score = (v: ApiVariant) => wantedIds.filter((id) => v.attribute_value_ids.includes(id)).length;
  return [...candidates].sort((a, b) => score(b) - score(a) || Number(b.is_default) - Number(a.is_default))[0];
}

/** False when no live variant holds this value at all (the option is shown disabled). */
export const isValueOffered = (detail: Pick<ApiProductDetail, "variants">, valueId: number): boolean =>
  liveVariants(detail).some((v) => v.attribute_value_ids.includes(valueId));

/** False when this value exists but not together with the other current choices (shown muted, still selectable). */
export function isCombinationOffered(
  detail: Pick<ApiProductDetail, "variants">,
  current: VariantSelection,
  attributeId: number,
  valueId: number,
): boolean {
  const others = Object.entries(current)
    .filter(([id]) => Number(id) !== attributeId)
    .map(([, value]) => value);
  return liveVariants(detail).some((v) => v.attribute_value_ids.includes(valueId) && others.every((o) => v.attribute_value_ids.includes(o)));
}

/** Human label of a variant from its attribute values: "Black · 256GB". */
export function variantLabel(detail: Pick<ApiProductDetail, "attributes">, variant: ApiVariant, language: Language = "en"): string {
  return detail.attributes
    .map((a) => a.values.find((v) => variant.attribute_value_ids.includes(v.id)))
    .filter((v): v is ApiAttributeValue => Boolean(v))
    .map((v) => (language === "bn" && v.value_bn ? v.value_bn : v.value_en))
    .join(" · ");
}

// ---------------------------------------------------------------------------
// Boundary: API product -> the mock-era `Product` the cart, wishlist and admin still use
// ---------------------------------------------------------------------------

/**
 * Stock is not known to the API until INV-01 (`availability.quantity` is null), but the mock cart
 * clamps quantities to a `maxStock`. Until FE-05 moves the cart to the server, an unknown quantity
 * is capped at this number.
 */
export const STOCK_UNKNOWN_CAP = 10;

const stockOf = (availability: { in_stock: boolean; quantity: number | null }): number =>
  !availability.in_stock ? 0 : availability.quantity ?? STOCK_UNKNOWN_CAP;

/**
 * Card -> Product with its single priced variant (the one `variant_id` names). Enough for
 * add-to-cart from a card, the wishlist and the admin lists. Prices become taka numbers because the
 * mock cart arithmetic is in taka; this is the only place poisha is divided.
 */
export function cardToProduct(card: ApiProductCard): Product {
  const image = cardImage(card);
  const regular = poishaToTaka(card.regular_price.amount);
  const selling = poishaToTaka(card.selling_price.amount);
  return {
    id: String(card.id),
    slug: card.slug,
    nameEn: card.name_en,
    nameBn: card.name_bn,
    categoryEn: card.category?.name_en ?? "",
    categoryBn: card.category?.name_bn ?? "",
    brand: card.brand?.name_en ?? "",
    descriptionEn: "",
    descriptionBn: "",
    regularPrice: regular,
    sellingPrice: selling,
    discountPercent: card.discount_percent || undefined,
    images: [image],
    variants: [
      {
        id: String(card.variant_id),
        sku: "",
        regularPrice: regular,
        sellingPrice: selling,
        stock: card.in_stock ? STOCK_UNKNOWN_CAP : 0,
        image,
      },
    ],
    inStock: card.in_stock,
    rating: card.rating.average,
    reviewCount: card.rating.count,
    featured: card.is_featured,
  };
}

/** One variant of a detail -> `ProductVariant` (the cart reads id, sku, price, stock, image, label). */
export function detailVariantToCart(detail: ApiProductDetail, variant: ApiVariant): ProductVariant {
  const attrValue = (code: string): string | undefined => {
    const attribute = detail.attributes.find((a) => a.code === code);
    return attribute?.values.find((v) => variant.attribute_value_ids.includes(v.id))?.value_en;
  };
  const gallery = galleryImages(detail, variant.id);
  return {
    id: String(variant.id),
    sku: variant.sku,
    color: attrValue("color"),
    size: attrValue("size"),
    storage: attrValue("storage"),
    label: variantLabel(detail, variant, "en") || undefined,
    regularPrice: poishaToTaka(variant.regular_price.amount),
    sellingPrice: poishaToTaka(variant.selling_price.amount),
    stock: stockOf(variant.availability),
    image: gallery[0],
  };
}

/** Detail -> `Product` with every live variant. */
export function detailToProduct(detail: ApiProductDetail): Product {
  const variants = liveVariants(detail).map((v) => detailVariantToCart(detail, v));
  const base = defaultVariant(detail);
  const mapped = base ? detailVariantToCart(detail, base) : undefined;
  return {
    id: String(detail.id),
    slug: detail.slug,
    nameEn: detail.name_en,
    nameBn: detail.name_bn,
    categoryEn: detail.category?.name_en ?? "",
    categoryBn: detail.category?.name_bn ?? "",
    brand: detail.brand?.name_en ?? "",
    descriptionEn: detail.description_en ?? "",
    descriptionBn: detail.description_bn ?? "",
    regularPrice: mapped?.regularPrice ?? poishaToTaka(detail.min_price.amount),
    sellingPrice: mapped?.sellingPrice ?? poishaToTaka(detail.min_price.amount),
    discountPercent: base?.discount_percent || undefined,
    images: galleryImages(detail, null),
    variants,
    inStock: variants.some((v) => v.stock > 0),
    rating: detail.rating.average,
    reviewCount: detail.rating.count,
    featured: detail.is_featured,
  };
}
