/**
 * Admin catalogue taxonomy: categories (a tree), brands, attributes and their values.
 * Endpoints: docs/API_CONTRACT.md §5.9 (categories), §5.10 (brands), §5.11 (attributes). All need a staff token; writes need `catalog.manage`.
 * Images are uploaded first (`adminCatalog.upload(file, "category" | "brand")`) and the returned `path` is sent as `image_path` / `logo_path`.
 */

import { api, type Paginated } from "./client";
import type { AdminAttribute, AdminBrand, AdminCategory } from "./admin-catalog";

const staff = { auth: "staff" as const };

export interface CategoryNode extends AdminCategory {
  children: CategoryNode[];
}

/**
 * The flat list (ordered by depth, sort_order, id) as a tree. A category whose parent is not in the list (filtered out) becomes a root.
 * Siblings keep the API's order, which is `sort_order`.
 */
export function buildCategoryTree(categories: AdminCategory[]): CategoryNode[] {
  const nodes = new Map<number, CategoryNode>(categories.map((c) => [c.id, { ...c, children: [] }]));
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_id === null ? undefined : nodes.get(node.parent_id);
    (parent ? parent.children : roots).push(node);
  }
  const bySort = (a: CategoryNode, b: CategoryNode) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id;
  const sortDeep = (list: CategoryNode[]) => {
    list.sort(bySort);
    list.forEach((n) => sortDeep(n.children));
  };
  sortDeep(roots);
  return roots;
}

/** The `items` for PUT /admin/categories/reorder after moving `id` one place up or down among its siblings; null when it cannot move. */
export function reorderSiblings(siblings: { id: number }[], id: number, direction: "up" | "down"): { id: number; sort_order: number }[] | null {
  const from = siblings.findIndex((s) => s.id === id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= siblings.length) return null;
  const order = siblings.map((s) => s.id);
  [order[from], order[to]] = [order[to], order[from]];
  return order.map((sid, index) => ({ id: sid, sort_order: index }));
}

/** The same for a drag: `id` dropped onto the place of `targetId`. */
export function reorderByDrop(siblings: { id: number }[], id: number, targetId: number): { id: number; sort_order: number }[] | null {
  const from = siblings.findIndex((s) => s.id === id);
  const to = siblings.findIndex((s) => s.id === targetId);
  if (from < 0 || to < 0 || from === to) return null;
  const order = siblings.map((s) => s.id);
  order.splice(to, 0, order.splice(from, 1)[0]);
  return order.map((sid, index) => ({ id: sid, sort_order: index }));
}

export interface CategoryForm {
  slug: string;
  nameEn: string;
  nameBn: string;
  /** "" = top level */
  parentId: string;
  /** A path from a fresh upload; "" keeps what is stored. */
  imagePath: string;
  bannerPath: string;
  /** Staff pressed "remove" on the stored picture. */
  removeImage: boolean;
  removeBanner: boolean;
  isActive: boolean;
  metaTitle: string;
  metaDescription: string;
}

export const emptyCategoryForm = (parentId = ""): CategoryForm => ({ slug: "", nameEn: "", nameBn: "", parentId, imagePath: "", bannerPath: "", removeImage: false, removeBanner: false, isActive: true, metaTitle: "", metaDescription: "" });

/** The API shows pictures as URLs, never as stored paths, so an edit form starts with no new path and only sends one after an upload. */
export const categoryToForm = (c: AdminCategory): CategoryForm => ({
  slug: c.slug,
  nameEn: c.name_en,
  nameBn: c.name_bn,
  parentId: c.parent_id === null ? "" : String(c.parent_id),
  imagePath: "",
  bannerPath: "",
  removeImage: false,
  removeBanner: false,
  isActive: c.is_active,
  metaTitle: c.meta_title ?? "",
  metaDescription: c.meta_description ?? "",
});

export function validateSlugAndNames(form: { slug: string; nameEn: string; nameBn: string }): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.nameEn.trim()) errors.name_en = "Enter the English name.";
  if (!form.nameBn.trim()) errors.name_bn = "Enter the Bangla name.";
  if (!/^[A-Za-z0-9_-]+$/.test(form.slug)) errors.slug = "Use letters, digits, dashes and underscores only.";
  return errors;
}

export function categoryPayload(form: CategoryForm): Record<string, unknown> {
  return {
    slug: form.slug.trim(),
    name_en: form.nameEn.trim(),
    name_bn: form.nameBn.trim(),
    parent_id: form.parentId ? Number(form.parentId) : null,
    ...(form.imagePath ? { image_path: form.imagePath } : form.removeImage ? { image_path: null } : {}),
    ...(form.bannerPath ? { banner_path: form.bannerPath } : form.removeBanner ? { banner_path: null } : {}),
    is_active: form.isActive,
    meta_title: form.metaTitle.trim() || null,
    meta_description: form.metaDescription.trim() || null,
  };
}

export interface BrandForm {
  slug: string;
  nameEn: string;
  nameBn: string;
  /** A path from a fresh upload; "" keeps what is stored. */
  logoPath: string;
  removeLogo: boolean;
  isActive: boolean;
}

export const emptyBrandForm = (): BrandForm => ({ slug: "", nameEn: "", nameBn: "", logoPath: "", removeLogo: false, isActive: true });
export const brandToForm = (b: AdminBrand): BrandForm => ({ slug: b.slug, nameEn: b.name_en, nameBn: b.name_bn, logoPath: "", removeLogo: false, isActive: b.is_active });

export const brandPayload = (form: BrandForm): Record<string, unknown> => ({
  slug: form.slug.trim(),
  name_en: form.nameEn.trim(),
  name_bn: form.nameBn.trim(),
  ...(form.logoPath ? { logo_path: form.logoPath } : form.removeLogo ? { logo_path: null } : {}),
  is_active: form.isActive,
});

export const ATTRIBUTE_DISPLAY_TYPES = ["text", "swatch"] as const;
export type AttributeDisplayType = (typeof ATTRIBUTE_DISPLAY_TYPES)[number];

export const SWATCH_HEX = /^#[0-9A-Fa-f]{6}$/;

export const adminTaxonomy = {
  categories: (query: { q?: string; isActive?: boolean; page?: number; perPage?: number } = {}): Promise<Paginated<AdminCategory>> =>
    api.paginated<AdminCategory>("/admin/categories", {
      ...staff,
      query: { q: query.q?.trim() || undefined, is_active: query.isActive === undefined ? undefined : query.isActive ? 1 : 0, page: query.page, per_page: query.perPage ?? 100 },
    }),
  createCategory: (payload: Record<string, unknown>) => api.post<AdminCategory>("/admin/categories", payload, staff),
  updateCategory: (id: number, payload: Record<string, unknown>) => api.patch<AdminCategory>(`/admin/categories/${id}`, payload, staff),
  /** CATEGORY_HAS_CHILDREN / CATEGORY_HAS_PRODUCTS (409) when it cannot go. */
  deleteCategory: (id: number) => api.delete<null>(`/admin/categories/${id}`, staff),
  reorderCategories: (items: { id: number; sort_order: number }[]) => api.put<null>("/admin/categories/reorder", { items }, staff),

  brands: (query: { q?: string; page?: number; perPage?: number } = {}): Promise<Paginated<AdminBrand>> =>
    api.paginated<AdminBrand>("/admin/brands", { ...staff, query: { q: query.q?.trim() || undefined, page: query.page, per_page: query.perPage ?? 20 } }),
  createBrand: (payload: Record<string, unknown>) => api.post<AdminBrand>("/admin/brands", payload, staff),
  updateBrand: (id: number, payload: Record<string, unknown>) => api.patch<AdminBrand>(`/admin/brands/${id}`, payload, staff),
  deleteBrand: (id: number) => api.delete<null>(`/admin/brands/${id}`, staff),

  attributes: (page = 1, perPage = 50): Promise<Paginated<AdminAttribute>> => api.paginated<AdminAttribute>("/admin/attributes", { ...staff, query: { page, per_page: perPage } }),
  createAttribute: (payload: { code: string; name_en: string; name_bn: string; display_type?: string; values?: { value_en: string; value_bn: string; swatch_hex?: string | null }[] }) =>
    api.post<AdminAttribute>("/admin/attributes", payload, staff),
  updateAttribute: (id: number, payload: { code?: string; name_en?: string; name_bn?: string; display_type?: string }) => api.patch<AdminAttribute>(`/admin/attributes/${id}`, payload, staff),
  deleteAttribute: (id: number) => api.delete<null>(`/admin/attributes/${id}`, staff),
  addValue: (attributeId: number, payload: { value_en: string; value_bn: string; swatch_hex?: string | null; sort_order?: number }) =>
    api.post<AdminAttribute["values"][number]>(`/admin/attributes/${attributeId}/values`, payload, staff),
  updateValue: (attributeId: number, valueId: number, payload: { value_en?: string; value_bn?: string; swatch_hex?: string | null; sort_order?: number }) =>
    api.patch<AdminAttribute["values"][number]>(`/admin/attributes/${attributeId}/values/${valueId}`, payload, staff),
  deleteValue: (attributeId: number, valueId: number) => api.delete<null>(`/admin/attributes/${attributeId}/values/${valueId}`, staff),
};
