/**
 * Content: the home page feed, static pages, and the admin screens that manage banners, home sections and pages.
 * Endpoints: docs/API_CONTRACT.md §5.23. Page bodies are HTML the server has already sanitised.
 */

import type { Language } from "@/types";
import { api, ApiError, type Paginated } from "./client";
import type { ApiCategoryNode, ApiProductCard } from "./catalog";
import { isoToLocalInput, localInputToIso } from "./coupons";

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

export type BannerPlacement = "hero" | "promo" | "strip";
export const BANNER_PLACEMENTS: BannerPlacement[] = ["hero", "promo", "strip"];

export interface HomeBanner {
  id: number;
  title_en: string;
  title_bn: string;
  subtitle_en: string | null;
  subtitle_bn: string | null;
  cta_label_en: string | null;
  cta_label_bn: string | null;
  image_desktop_url: string;
  image_mobile_url: string | null;
  link_url: string | null;
}

export interface HomeCategory {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
  image_url: string | null;
}

export type HomeSectionType = "featured" | "new_arrivals" | "best_selling" | "category_products" | "manual_products" | "category_grid";

export interface HomeSection {
  id: number;
  type: HomeSectionType;
  title_en: string;
  title_bn: string;
  products?: ApiProductCard[];
  categories?: HomeCategory[];
}

export interface HomeFeed {
  banners: Record<BannerPlacement, HomeBanner[]>;
  sections: HomeSection[];
  featured_categories: HomeCategory[];
}

export interface PageLink {
  slug: string;
  title_en: string;
  title_bn: string;
}

export interface StaticPage extends PageLink {
  body_en: string;
  body_bn: string;
  meta_title: string | null;
  meta_description: string | null;
  updated_at: string;
}

/** `revalidate` is for Server Components (the home page and static pages are cached for a minute). */
const cached = (revalidate: number) => ({ next: { revalidate } });

export const cms = {
  home: (revalidate = 60) => api.get<HomeFeed>("/home", cached(revalidate)),
  pages: (revalidate = 60) => api.get<PageLink[]>("/pages", cached(revalidate)),
  page: (slug: string, revalidate = 60) => api.get<StaticPage>(`/pages/${encodeURIComponent(slug)}`, cached(revalidate)),
};

/** The home feed with the three placements guaranteed, even when an older or partial response leaves some out. */
export function normalizeHomeFeed(feed: Partial<HomeFeed> | null | undefined): HomeFeed {
  return {
    banners: { hero: feed?.banners?.hero ?? [], promo: feed?.banners?.promo ?? [], strip: feed?.banners?.strip ?? [] },
    sections: feed?.sections ?? [],
    featured_categories: feed?.featured_categories ?? [],
  };
}

/** A home category tile as the catalogue's category node, so the existing category grid can show it. */
export const homeCategoryToNode = (c: HomeCategory, index: number): ApiCategoryNode => ({ ...c, sort_order: index, children: [] });

export const pickLanguage = (en: string | null | undefined, bn: string | null | undefined, language: Language): string =>
  (language === "bn" ? bn || en : en || bn) ?? "";

/** The link of a banner: a site path or an https URL. Anything else (should not happen: the API refuses it) falls back to the catalogue. */
export function safeBannerLink(link: string | null | undefined): string {
  if (link && (/^\/(?!\/)/.test(link) || /^https:\/\//i.test(link))) return link;
  return "/products";
}

export const isExternalLink = (link: string): boolean => /^https?:\/\//i.test(link);

// ---------------------------------------------------------------------------
// Admin: wire types
// ---------------------------------------------------------------------------

export type ScheduleState = "live" | "scheduled" | "expired" | "inactive";
export const SCHEDULE_STATES: ScheduleState[] = ["live", "scheduled", "expired", "inactive"];

export interface AdminBanner {
  id: number;
  placement: BannerPlacement;
  title_en: string;
  title_bn: string;
  subtitle_en: string | null;
  subtitle_bn: string | null;
  cta_label_en: string | null;
  cta_label_bn: string | null;
  image_desktop_path: string;
  image_desktop_url: string;
  image_mobile_path: string | null;
  image_mobile_url: string | null;
  link_url: string | null;
  sort_order: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  state: ScheduleState;
}

export interface SectionConfig {
  limit?: number;
  category_id?: number;
  product_ids?: number[];
  category_ids?: number[];
}

export interface AdminHomeSection {
  id: number;
  type: HomeSectionType;
  title_en: string;
  title_bn: string;
  config: SectionConfig;
  sort_order: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  state: ScheduleState;
}

export interface AdminPage {
  id: number;
  slug: string;
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  meta_title: string | null;
  meta_description: string | null;
  is_published: boolean;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Forms -> payloads (pure)
// ---------------------------------------------------------------------------

export type CmsFormResult = { ok: true; payload: Record<string, unknown> } | { ok: false; errors: Record<string, string> };

const intOrNull = (text: string): number | null | undefined => {
  if (!text.trim()) return null;
  return /^-?\d+$/.test(text.trim()) ? Number(text.trim()) : undefined;
};

/** A schedule pair from two datetime-local inputs; adds an error when one is unreadable or the end is not after the start. */
function scheduleOf(startsAt: string, endsAt: string, errors: Record<string, string>): { starts_at: string | null; ends_at: string | null } {
  const starts = localInputToIso(startsAt);
  const ends = localInputToIso(endsAt);
  if (starts === undefined) errors.starts_at = "Enter a valid date and time.";
  if (ends === undefined) errors.ends_at = "Enter a valid date and time.";
  if (starts && ends && new Date(ends).getTime() <= new Date(starts).getTime()) errors.ends_at = "The end must be after the start.";
  return { starts_at: starts ?? null, ends_at: ends ?? null };
}

export interface BannerForm {
  placement: BannerPlacement;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  ctaLabelEn: string;
  ctaLabelBn: string;
  /** What the API gave back (`path`) or what an upload returned; the preview url is kept for display only. */
  imageDesktopPath: string;
  imageDesktopUrl: string;
  imageMobilePath: string;
  imageMobileUrl: string;
  linkUrl: string;
  sortOrder: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export const emptyBannerForm = (placement: BannerPlacement = "hero"): BannerForm => ({
  placement,
  titleEn: "",
  titleBn: "",
  subtitleEn: "",
  subtitleBn: "",
  ctaLabelEn: "",
  ctaLabelBn: "",
  imageDesktopPath: "",
  imageDesktopUrl: "",
  imageMobilePath: "",
  imageMobileUrl: "",
  linkUrl: "",
  sortOrder: "0",
  startsAt: "",
  endsAt: "",
  isActive: true,
});

export const bannerToForm = (b: AdminBanner): BannerForm => ({
  placement: b.placement,
  titleEn: b.title_en,
  titleBn: b.title_bn,
  subtitleEn: b.subtitle_en ?? "",
  subtitleBn: b.subtitle_bn ?? "",
  ctaLabelEn: b.cta_label_en ?? "",
  ctaLabelBn: b.cta_label_bn ?? "",
  imageDesktopPath: b.image_desktop_path,
  imageDesktopUrl: b.image_desktop_url,
  imageMobilePath: b.image_mobile_path ?? "",
  imageMobileUrl: b.image_mobile_url ?? "",
  linkUrl: b.link_url ?? "",
  sortOrder: String(b.sort_order),
  startsAt: isoToLocalInput(b.starts_at),
  endsAt: isoToLocalInput(b.ends_at),
  isActive: b.is_active,
});

/** Same rule as the API: a site path starting with a single slash, or an https URL. */
export const isValidBannerLink = (link: string): boolean => /^\/(?!\/)\S*$/.test(link) || /^https:\/\/\S+$/i.test(link);

export function bannerFormToPayload(form: BannerForm): CmsFormResult {
  const errors: Record<string, string> = {};
  if (!form.titleEn.trim()) errors.title_en = "Enter the English title.";
  if (!form.titleBn.trim()) errors.title_bn = "Enter the Bangla title.";
  if (!form.imageDesktopPath) errors.image_desktop_path = "Upload the desktop image.";
  if (form.linkUrl.trim() && !isValidBannerLink(form.linkUrl.trim())) errors.link_url = "Use a site path like /products or an https:// address.";
  const sort = intOrNull(form.sortOrder);
  if (sort === undefined) errors.sort_order = "Enter a whole number.";
  const schedule = scheduleOf(form.startsAt, form.endsAt, errors);
  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    payload: {
      placement: form.placement,
      title_en: form.titleEn.trim(),
      title_bn: form.titleBn.trim(),
      subtitle_en: form.subtitleEn.trim() || null,
      subtitle_bn: form.subtitleBn.trim() || null,
      cta_label_en: form.ctaLabelEn.trim() || null,
      cta_label_bn: form.ctaLabelBn.trim() || null,
      image_desktop_path: form.imageDesktopPath,
      image_mobile_path: form.imageMobilePath || null,
      link_url: form.linkUrl.trim() || null,
      sort_order: sort ?? 0,
      ...schedule,
      is_active: form.isActive,
    },
  };
}

export const SECTION_TYPES: { type: HomeSectionType; label: string; hint: string }[] = [
  { type: "featured", label: "Featured products", hint: "Products flagged featured, most sold first." },
  { type: "new_arrivals", label: "New arrivals", hint: "The newest published products." },
  { type: "best_selling", label: "Best selling", hint: "The most sold products." },
  { type: "category_products", label: "Products of a category", hint: "Products in one category and its subcategories." },
  { type: "manual_products", label: "Hand-picked products", hint: "Exactly these products, in this order." },
  { type: "category_grid", label: "Category tiles", hint: "A row of category tiles, in this order." },
];

export const sectionTypeLabel = (type: string): string => SECTION_TYPES.find((t) => t.type === type)?.label ?? type;

export const MAX_SECTION_LIMIT = 24;
export const MAX_MANUAL_PRODUCTS = 24;
export const MAX_GRID_CATEGORIES = 12;

export interface SectionForm {
  type: HomeSectionType;
  titleEn: string;
  titleBn: string;
  limit: string;
  categoryId: string;
  productIds: number[];
  categoryIds: number[];
  sortOrder: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export const emptySectionForm = (): SectionForm => ({
  type: "featured",
  titleEn: "",
  titleBn: "",
  limit: "",
  categoryId: "",
  productIds: [],
  categoryIds: [],
  sortOrder: "0",
  startsAt: "",
  endsAt: "",
  isActive: true,
});

export const sectionToForm = (s: AdminHomeSection): SectionForm => ({
  type: s.type,
  titleEn: s.title_en,
  titleBn: s.title_bn,
  limit: s.config.limit !== undefined ? String(s.config.limit) : "",
  categoryId: s.config.category_id !== undefined ? String(s.config.category_id) : "",
  productIds: s.config.product_ids ?? [],
  categoryIds: s.config.category_ids ?? [],
  sortOrder: String(s.sort_order),
  startsAt: isoToLocalInput(s.starts_at),
  endsAt: isoToLocalInput(s.ends_at),
  isActive: s.is_active,
});

/** The `config` a type needs and nothing else (the API drops keys a type does not use, but sending them is noise). */
export function sectionConfigOf(form: SectionForm, errors: Record<string, string>): SectionConfig {
  const limit = form.limit.trim() ? Number(form.limit.trim()) : undefined;
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > MAX_SECTION_LIMIT)) errors["config.limit"] = `Enter a number from 1 to ${MAX_SECTION_LIMIT}.`;

  switch (form.type) {
    case "featured":
    case "new_arrivals":
    case "best_selling":
      return limit !== undefined ? { limit } : {};
    case "category_products": {
      const id = Number(form.categoryId);
      if (!Number.isInteger(id) || id < 1) errors["config.category_id"] = "Choose a category.";
      return { category_id: id, ...(limit !== undefined ? { limit } : {}) };
    }
    case "manual_products":
      if (form.productIds.length < 1) errors["config.product_ids"] = "Pick at least one product.";
      if (form.productIds.length > MAX_MANUAL_PRODUCTS) errors["config.product_ids"] = `At most ${MAX_MANUAL_PRODUCTS} products.`;
      return { product_ids: form.productIds };
    case "category_grid":
      if (form.categoryIds.length < 1) errors["config.category_ids"] = "Pick at least one category.";
      if (form.categoryIds.length > MAX_GRID_CATEGORIES) errors["config.category_ids"] = `At most ${MAX_GRID_CATEGORIES} categories.`;
      return { category_ids: form.categoryIds };
  }
}

export function sectionFormToPayload(form: SectionForm): CmsFormResult {
  const errors: Record<string, string> = {};
  if (!form.titleEn.trim()) errors.title_en = "Enter the English title.";
  if (!form.titleBn.trim()) errors.title_bn = "Enter the Bangla title.";
  const sort = intOrNull(form.sortOrder);
  if (sort === undefined) errors.sort_order = "Enter a whole number.";
  const config = sectionConfigOf(form, errors);
  const schedule = scheduleOf(form.startsAt, form.endsAt, errors);
  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    payload: {
      type: form.type,
      title_en: form.titleEn.trim(),
      title_bn: form.titleBn.trim(),
      config,
      sort_order: sort ?? 0,
      ...schedule,
      is_active: form.isActive,
    },
  };
}

export interface PageForm {
  slug: string;
  titleEn: string;
  titleBn: string;
  bodyEn: string;
  bodyBn: string;
  metaTitle: string;
  metaDescription: string;
  isPublished: boolean;
}

export const emptyPageForm = (): PageForm => ({ slug: "", titleEn: "", titleBn: "", bodyEn: "", bodyBn: "", metaTitle: "", metaDescription: "", isPublished: false });

export const pageToForm = (p: AdminPage): PageForm => ({
  slug: p.slug,
  titleEn: p.title_en,
  titleBn: p.title_bn,
  bodyEn: p.body_en,
  bodyBn: p.body_bn,
  metaTitle: p.meta_title ?? "",
  metaDescription: p.meta_description ?? "",
  isPublished: p.is_published,
});

export const isValidPageSlug = (slug: string): boolean => /^[A-Za-z0-9_-]+$/.test(slug);

/** `editing` leaves the slug out of the payload: it is fixed once a page exists. */
export function pageFormToPayload(form: PageForm, editing: boolean): CmsFormResult {
  const errors: Record<string, string> = {};
  if (!editing && !isValidPageSlug(form.slug.trim())) errors.slug = "Use letters, digits, dashes and underscores only.";
  if (!form.titleEn.trim()) errors.title_en = "Enter the English title.";
  if (!form.titleBn.trim()) errors.title_bn = "Enter the Bangla title.";
  if (!form.bodyEn.trim()) errors.body_en = "Enter the English text.";
  if (!form.bodyBn.trim()) errors.body_bn = "Enter the Bangla text.";
  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    payload: {
      ...(editing ? {} : { slug: form.slug.trim() }),
      title_en: form.titleEn.trim(),
      title_bn: form.titleBn.trim(),
      body_en: form.bodyEn,
      body_bn: form.bodyBn,
      meta_title: form.metaTitle.trim() || null,
      meta_description: form.metaDescription.trim() || null,
      is_published: form.isPublished,
    },
  };
}

/** Moves the item at `index` one place up (-1) or down (+1); returns a new array, the same one when it cannot move. */
export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** True when the failure means "you may not": FORBIDDEN, so the screen can say so instead of a generic error. */
export const isForbidden = (e: unknown): boolean => e instanceof ApiError && (e.status === 403 || e.code === "FORBIDDEN");

// ---------------------------------------------------------------------------
// Admin wrappers (cms.manage)
// ---------------------------------------------------------------------------

const staff = { auth: "staff" as const };

export interface CmsListQuery {
  q?: string;
  placement?: string;
  type?: string;
  state?: string;
  isPublished?: string;
  /** Banners: `sort_order`, `placement`, `title_en`, `starts_at`, `ends_at`, `created_at`. Sections: `sort_order`, `type`, `created_at`. Pages: `id`, `slug`, `title_en`, `updated_at`, `created_at`. A leading `-` is descending. */
  sort?: string;
  page?: number;
  perPage?: number;
}

const listQuery = (query: CmsListQuery) => ({
  q: query.q?.trim() || undefined,
  placement: query.placement || undefined,
  type: query.type || undefined,
  state: query.state || undefined,
  is_published: query.isPublished || undefined,
  sort: query.sort || undefined,
  page: query.page && query.page > 1 ? query.page : undefined,
  per_page: query.perPage ?? 20,
});

export const adminBanners = {
  list: (query: CmsListQuery = {}): Promise<Paginated<AdminBanner>> => api.paginated<AdminBanner>("/admin/banners", { ...staff, query: listQuery(query) }),
  create: (payload: Record<string, unknown>) => api.post<AdminBanner>("/admin/banners", payload, staff),
  update: (id: number, payload: Record<string, unknown>) => api.patch<AdminBanner>(`/admin/banners/${id}`, payload, staff),
  remove: (id: number) => api.delete<null>(`/admin/banners/${id}`, staff),
};

export const adminHomeSections = {
  list: (query: CmsListQuery = {}): Promise<Paginated<AdminHomeSection>> => api.paginated<AdminHomeSection>("/admin/home-sections", { ...staff, query: listQuery(query) }),
  create: (payload: Record<string, unknown>) => api.post<AdminHomeSection>("/admin/home-sections", payload, staff),
  update: (id: number, payload: Record<string, unknown>) => api.patch<AdminHomeSection>(`/admin/home-sections/${id}`, payload, staff),
  remove: (id: number) => api.delete<null>(`/admin/home-sections/${id}`, staff),
};

export const adminPages = {
  list: (query: CmsListQuery = {}): Promise<Paginated<AdminPage>> => api.paginated<AdminPage>("/admin/pages", { ...staff, query: listQuery(query) }),
  get: (id: number) => api.get<AdminPage>(`/admin/pages/${id}`, staff),
  create: (payload: Record<string, unknown>) => api.post<AdminPage>("/admin/pages", payload, staff),
  update: (id: number, payload: Record<string, unknown>) => api.patch<AdminPage>(`/admin/pages/${id}`, payload, staff),
  remove: (id: number) => api.delete<null>(`/admin/pages/${id}`, staff),
};

export const SCHEDULE_STATE_STYLE: Record<ScheduleState, string> = {
  live: "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
  scheduled: "bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-500/30",
  expired: "bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
  inactive: "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700",
};
