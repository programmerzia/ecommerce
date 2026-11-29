/**
 * Admin catalogue: products with nested variants, images, attributes, and the category and brand
 * pickers. Endpoints: docs/API_CONTRACT.md §5.6, §5.7, §5.9, §5.10, §5.11. All need a staff token.
 *
 * Prices are entered in taka by staff and sent as integer poisha. The conversion is a string parse
 * (`parseTakaToPoisha`), never `Number(input) * 100`, so "1450.10" cannot become 145009.99999.
 */

import type { BulkResult, RawProductImport } from "./bulk";
import { api, type Paginated } from "./client";
import type { Money } from "./money";

// ---------------------------------------------------------------------------
// Taka text <-> integer poisha
// ---------------------------------------------------------------------------

/** Mirrors the API's ceiling (ProductRules::MAX_POISHA). */
export const MAX_POISHA = 999_999_999_999;

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

/**
 * "1450", "1,450.5", "১৪৫০.৫০" -> 145000 / 145050 / 145050. Returns null for anything that is not a
 * non-negative amount with at most two decimals (so "1.234", "-5", "1e3", "" and "abc" are all null).
 * Pure string and integer work: no float is ever multiplied.
 */
export function parseTakaToPoisha(input: string): number | null {
  const text = input
    .trim()
    .replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)))
    .replace(/,/g, "");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const poisha = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0") || 0);
  return Number.isSafeInteger(poisha) && poisha <= MAX_POISHA ? poisha : null;
}

/** 145000 -> "1450", 145050 -> "1450.50": what an input shows when editing an existing price. */
export function poishaToTakaText(poisha: number): string {
  const whole = Math.trunc(poisha / 100);
  const frac = poisha % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

export type ProductStatus = "draft" | "active" | "archived";
export const PRODUCT_STATUSES: ProductStatus[] = ["draft", "active", "archived"];

export interface AdminAttributeLine {
  attribute_id: number;
  code: string;
  name_en: string;
  name_bn: string;
  display_type: string;
  value_id: number;
  value_en: string;
  value_bn: string;
  swatch_hex: string | null;
}

export interface AdminVariant {
  id: number;
  sku: string;
  regular_price: Money;
  selling_price: Money;
  purchase_cost: Money | null;
  discount_percent: number;
  weight_grams: number | null;
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
  attributes?: AdminAttributeLine[];
}

export interface AdminImage {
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

export interface AdminProduct {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  short_description_en: string | null;
  short_description_bn: string | null;
  description_en: string | null;
  description_bn: string | null;
  status: ProductStatus;
  is_featured: boolean;
  cod_allowed: boolean;
  weight_grams: number | null;
  min_price: Money | null;
  max_price: Money | null;
  rating: { average: number; count: number };
  sold_count: number;
  published_at: string | null;
  meta_title_en?: string | null;
  meta_title_bn?: string | null;
  meta_description_en?: string | null;
  meta_description_bn?: string | null;
  brand: { id: number; slug: string; name_en: string; name_bn: string } | null;
  category: { id: number; slug: string; name_en: string; name_bn: string; path: string };
  additional_categories?: { id: number; slug: string; name_en: string; name_bn: string }[];
  variants: AdminVariant[];
  images: AdminImage[];
}

export interface AdminCategory {
  id: number;
  parent_id: number | null;
  slug: string;
  name_en: string;
  name_bn: string;
  is_active: boolean;
  depth: number;
  image_url?: string | null;
  banner_url?: string | null;
  sort_order?: number;
  meta_title?: string | null;
  meta_description?: string | null;
  /** "Phones > Android": the ancestors' names joined (display only). */
  path?: string;
}

export interface AdminBrand {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  is_active: boolean;
  logo_url?: string | null;
}

export interface AdminAttribute {
  id: number;
  code: string;
  name_en: string;
  name_bn: string;
  display_type: string;
  values: { id: number; attribute_id?: number; value_en: string; value_bn: string; swatch_hex?: string | null; sort_order?: number }[];
}

export interface AdminUpload {
  id: string;
  path: string;
  url: string;
  width: number;
  height: number;
  size: number;
  mime: string;
}

export interface AdminProductQuery {
  q?: string;
  status?: ProductStatus;
  categoryId?: number;
  brandId?: number;
  /** Some variant is in this stock state: out = available 0, low = at or below its threshold, in = above. */
  stock?: "" | "in" | "low" | "out";
  /** Taka text; sent as poisha (the product's price range reaches that far). */
  minPrice?: string;
  maxPrice?: string;
  featured?: boolean;
  /** `id`, `created_at`, `updated_at`, `name_en`, `status`, `min_price`, `sold_count`; a leading `-` is descending. */
  sort?: string;
  page?: number;
  perPage?: number;
}

// ---------------------------------------------------------------------------
// Form model <-> payload
// ---------------------------------------------------------------------------

export interface VariantForm {
  /** Present for a variant that already exists; absent for a new one. */
  id?: number;
  sku: string;
  /** Taka as typed. */
  regularPrice: string;
  sellingPrice: string;
  purchaseCost: string;
  isDefault: boolean;
  isActive: boolean;
  /** attribute id -> value id */
  options: Record<number, number>;
}

export interface ProductForm {
  slug: string;
  nameEn: string;
  nameBn: string;
  categoryId: string;
  brandId: string;
  status: ProductStatus;
  descriptionEn: string;
  descriptionBn: string;
  isFeatured: boolean;
  codAllowed: boolean;
  metaTitleEn: string;
  metaTitleBn: string;
  metaDescriptionEn: string;
  metaDescriptionBn: string;
  /** attribute ids this product's variants differ by */
  attributeIds: number[];
  variants: VariantForm[];
}

export const emptyVariantForm = (isDefault = false): VariantForm => ({
  sku: "",
  regularPrice: "",
  sellingPrice: "",
  purchaseCost: "",
  isDefault,
  isActive: true,
  options: {},
});

export const emptyProductForm = (): ProductForm => ({
  slug: "",
  nameEn: "",
  nameBn: "",
  categoryId: "",
  brandId: "",
  status: "draft",
  descriptionEn: "",
  descriptionBn: "",
  isFeatured: false,
  codAllowed: true,
  metaTitleEn: "",
  metaTitleBn: "",
  metaDescriptionEn: "",
  metaDescriptionBn: "",
  attributeIds: [],
  variants: [emptyVariantForm(true)],
});

/** "Galaxy S24 Ultra!" -> "galaxy-s24-ultra": the slug suggested from the English name (the API wants alpha-dash ASCII). */
export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);

export function productToForm(product: AdminProduct): ProductForm {
  const attributeIds = [...new Set(product.variants.flatMap((v) => (v.attributes ?? []).map((a) => a.attribute_id)))];
  return {
    slug: product.slug,
    nameEn: product.name_en,
    nameBn: product.name_bn,
    categoryId: String(product.category.id),
    brandId: product.brand ? String(product.brand.id) : "",
    status: product.status,
    descriptionEn: product.description_en ?? "",
    descriptionBn: product.description_bn ?? "",
    isFeatured: product.is_featured,
    codAllowed: product.cod_allowed,
    metaTitleEn: product.meta_title_en ?? "",
    metaTitleBn: product.meta_title_bn ?? "",
    metaDescriptionEn: product.meta_description_en ?? "",
    metaDescriptionBn: product.meta_description_bn ?? "",
    attributeIds,
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      regularPrice: poishaToTakaText(v.regular_price.amount),
      sellingPrice: poishaToTakaText(v.selling_price.amount),
      purchaseCost: v.purchase_cost ? poishaToTakaText(v.purchase_cost.amount) : "",
      isDefault: v.is_default,
      isActive: v.is_active,
      options: Object.fromEntries((v.attributes ?? []).map((a) => [a.attribute_id, a.value_id])),
    })),
  };
}

/** The API's limits for the SEO fields, and the lengths search engines show before cutting a result off. */
export const SEO_TITLE_MAX = 255;
export const SEO_DESCRIPTION_MAX = 500;
export const SEO_TITLE_SHOWN = 60;
export const SEO_DESCRIPTION_SHOWN = 160;

export type SeoCounterState = "empty" | "good" | "long" | "over";

/** How a counter reads: empty, within what search results show, past that (cut off in results) or past what the API takes. */
export function seoCounterState(length: number, shown: number, max: number): SeoCounterState {
  if (length === 0) return "empty";
  if (length > max) return "over";
  return length > shown ? "long" : "good";
}

/** What a search result would show: the SEO text when filled, else the product name / short description, cut at the shown length. */
export function seoPreview(input: { seoTitle: string; name: string; seoDescription: string; fallbackDescription: string }): { title: string; description: string } {
  const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
  return {
    title: cut(input.seoTitle.trim() || input.name.trim(), SEO_TITLE_SHOWN),
    description: cut(input.seoDescription.trim() || input.fallbackDescription.trim(), SEO_DESCRIPTION_SHOWN),
  };
}

export type FormResult<T> = { ok: true; payload: T } | { ok: false; errors: Record<string, string> };

/**
 * The create / update body for a product form. Field errors use the API's own paths
 * (`variants.1.selling_price`) so client and server errors land on the same inputs.
 * An update sends `variants` as the complete list: existing ids keep their identity.
 */
export function productFormToPayload(form: ProductForm): FormResult<Record<string, unknown>> {
  const errors: Record<string, string> = {};
  const categoryId = Number(form.categoryId);
  if (!form.nameEn.trim()) errors.name_en = "Enter the English name.";
  if (!form.nameBn.trim()) errors.name_bn = "Enter the Bangla name.";
  if (!/^[A-Za-z0-9_-]+$/.test(form.slug)) errors.slug = "Use letters, digits, dashes and underscores only.";
  if (!Number.isInteger(categoryId) || categoryId < 1) errors.category_id = "Choose a category.";
  if (form.variants.length === 0) errors.variants = "Add at least one variant.";
  if (form.metaTitleEn.trim().length > SEO_TITLE_MAX) errors.meta_title_en = `At most ${SEO_TITLE_MAX} characters.`;
  if (form.metaTitleBn.trim().length > SEO_TITLE_MAX) errors.meta_title_bn = `At most ${SEO_TITLE_MAX} characters.`;
  if (form.metaDescriptionEn.trim().length > SEO_DESCRIPTION_MAX) errors.meta_description_en = `At most ${SEO_DESCRIPTION_MAX} characters.`;
  if (form.metaDescriptionBn.trim().length > SEO_DESCRIPTION_MAX) errors.meta_description_bn = `At most ${SEO_DESCRIPTION_MAX} characters.`;

  const variants = form.variants.map((v, i) => {
    const regular = parseTakaToPoisha(v.regularPrice);
    const selling = parseTakaToPoisha(v.sellingPrice);
    const cost = v.purchaseCost.trim() === "" ? null : parseTakaToPoisha(v.purchaseCost);
    if (!v.sku.trim()) errors[`variants.${i}.sku`] = "Enter a SKU.";
    if (regular === null) errors[`variants.${i}.regular_price`] = "Enter an amount in taka, e.g. 1450 or 1450.50.";
    if (selling === null) errors[`variants.${i}.selling_price`] = "Enter an amount in taka, e.g. 1450 or 1450.50.";
    if (v.purchaseCost.trim() !== "" && cost === null) errors[`variants.${i}.purchase_cost`] = "Enter an amount in taka, e.g. 1450 or 1450.50.";
    if (regular !== null && selling !== null && selling > regular) errors[`variants.${i}.selling_price`] = "Selling price cannot be above the regular price.";
    const missing = form.attributeIds.filter((id) => !v.options[id]);
    if (missing.length) errors[`variants.${i}.attribute_value_ids`] = "Choose a value for every option.";

    return {
      ...(v.id !== undefined ? { id: v.id } : {}),
      sku: v.sku.trim(),
      regular_price: regular,
      selling_price: selling,
      purchase_cost: cost,
      is_default: v.isDefault,
      is_active: v.isActive,
      attribute_value_ids: form.attributeIds.map((id) => v.options[id]).filter((id): id is number => Boolean(id)),
    };
  });

  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    payload: {
      slug: form.slug.trim(),
      name_en: form.nameEn.trim(),
      name_bn: form.nameBn.trim(),
      category_id: categoryId,
      brand_id: form.brandId ? Number(form.brandId) : null,
      description_en: form.descriptionEn.trim() || null,
      description_bn: form.descriptionBn.trim() || null,
      status: form.status,
      is_featured: form.isFeatured,
      cod_allowed: form.codAllowed,
      meta_title_en: form.metaTitleEn.trim() || null,
      meta_title_bn: form.metaTitleBn.trim() || null,
      meta_description_en: form.metaDescriptionEn.trim() || null,
      meta_description_bn: form.metaDescriptionBn.trim() || null,
      variants,
    },
  };
}

/** Flattens an ApiError's `errors` ({ "variants.0.sku": ["..."] }) to one message per field. */
export function firstFieldErrors(errors: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [field, value] of Object.entries(errors ?? {})) {
    if (Array.isArray(value) && value.length) out[field] = String(value[0]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Wrappers
// ---------------------------------------------------------------------------

const staff = { auth: "staff" as const };

const takaFilter = (text: string | undefined): number | undefined => (text?.trim() ? (parseTakaToPoisha(text) ?? undefined) : undefined);

/** The list filters as the export endpoint takes them (same names as the list). */
export function productExportQuery(query: AdminProductQuery): Record<string, string | number | undefined> {
  return {
    q: query.q?.trim() || undefined,
    status: query.status,
    category_id: query.categoryId,
    brand_id: query.brandId,
    stock: query.stock || undefined,
    min_price: takaFilter(query.minPrice),
    max_price: takaFilter(query.maxPrice),
    featured: query.featured ? 1 : undefined,
    sort: query.sort || undefined,
  };
}

export type ProductBulkAction = "activate" | "deactivate" | "delete" | "set_category" | "set_brand";

export const adminCatalog = {
  duplicate: (id: number) => api.post<AdminProduct>(`/admin/products/${id}/duplicate`, undefined, staff),

  /** Each item goes through the single-product action; a delete with stock is that item's VARIANT_HAS_STOCK. Result `id` = product id. */
  bulk: (ids: number[], action: ProductBulkAction, extra: { categoryId?: number; brandId?: number | null } = {}) =>
    api.post<BulkResult>(
      "/admin/products/bulk",
      { ids, action, ...(action === "set_category" ? { category_id: extra.categoryId } : {}), ...(action === "set_brand" ? { brand_id: extra.brandId ?? null } : {}) },
      staff,
    ),

  /** `dryRun` writes nothing. Stock never changes through an import. */
  importCsv: (file: File, dryRun: boolean) => {
    const formData = new FormData();
    formData.set("file", file);
    formData.set("dry_run", dryRun ? "1" : "0");
    return api.post<RawProductImport>("/admin/products/import", undefined, { ...staff, formData });
  },

  products: (query: AdminProductQuery = {}): Promise<Paginated<AdminProduct>> =>
    api.paginated<AdminProduct>("/admin/products", {
      ...staff,
      query: {
        q: query.q?.trim() || undefined,
        status: query.status,
        category_id: query.categoryId,
        brand_id: query.brandId,
        stock: query.stock || undefined,
        min_price: takaFilter(query.minPrice),
        max_price: takaFilter(query.maxPrice),
        featured: query.featured ? 1 : undefined,
        sort: query.sort || undefined,
        page: query.page,
        per_page: query.perPage ?? 20,
      },
    }),

  product: (id: number) => api.get<AdminProduct>(`/admin/products/${id}`, staff),
  createProduct: (payload: Record<string, unknown>) => api.post<AdminProduct>("/admin/products", payload, staff),
  updateProduct: (id: number, payload: Record<string, unknown>) => api.patch<AdminProduct>(`/admin/products/${id}`, payload, staff),
  setStatus: (id: number, status: ProductStatus) => api.patch<AdminProduct>(`/admin/products/${id}`, { status }, staff),
  /** Refused with VARIANT_HAS_STOCK (errors.skus) while a variant still holds stock. */
  deleteProduct: (id: number) => api.delete<null>(`/admin/products/${id}`, staff),

  /** Every call answers the whole gallery in display order. */
  addImage: (productId: number, path: string, variantId?: number | null) =>
    api.post<AdminImage[]>(`/admin/products/${productId}/images`, { path, ...(variantId ? { variant_id: variantId } : {}) }, staff),
  reorderImages: (productId: number, ids: number[]) => api.put<AdminImage[]>(`/admin/products/${productId}/images/reorder`, { ids }, staff),
  deleteImage: (productId: number, imageId: number) => api.delete<AdminImage[]>(`/admin/products/${productId}/images/${imageId}`, staff),

  /** multipart upload; the returned `path` goes into addImage. */
  upload(file: File, purpose: "product" | "brand" | "category" | "banner"): Promise<AdminUpload> {
    const formData = new FormData();
    formData.set("file", file);
    formData.set("purpose", purpose);
    return api.post<AdminUpload>("/admin/uploads", undefined, { ...staff, formData });
  },

  attributes: () => api.paginated<AdminAttribute>("/admin/attributes", { ...staff, query: { per_page: 100 } }).then((r) => r.items),
  categories: () => api.paginated<AdminCategory>("/admin/categories", { ...staff, query: { per_page: 100 } }).then((r) => r.items),
  brands: () => api.paginated<AdminBrand>("/admin/brands", { ...staff, query: { per_page: 100 } }).then((r) => r.items),
};

/** Category label with its depth shown as indentation dashes: "— Phones". */
export const categoryOptionLabel = (c: Pick<AdminCategory, "name_en" | "depth">): string => `${"— ".repeat(Math.max(0, c.depth))}${c.name_en}`;
