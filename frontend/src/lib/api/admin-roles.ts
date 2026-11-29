/**
 * Roles and the permission matrix. Endpoints: docs/API_CONTRACT.md §5.21 and §5.43
 * (GET /admin/permissions, GET/POST/PUT/DELETE /admin/roles). The server is the authority: it refuses to grant a permission
 * the signed-in staff member does not hold (403 FORBIDDEN, errors.permission), so the screen disables those boxes and says why.
 */

import type { Language } from "@/types";
import { api, ApiError } from "./client";

export interface PermissionItem {
  name: string;
  label_en: string;
  label_bn: string;
}

export interface PermissionGroup {
  module: string;
  label_en: string;
  label_bn: string;
  permissions: PermissionItem[];
}

export interface AdminRole {
  id: number;
  name: string;
  is_built_in: boolean;
  staff_count: number;
  permissions: string[];
}

export const ROLE_NAME_PATTERN = /^[a-z0-9-]+$/;

const staff = { auth: "staff" as const };

export const adminRoles = {
  list: () => api.get<AdminRole[]>("/admin/roles", staff),
  permissions: () => api.get<PermissionGroup[]>("/admin/permissions", staff),
  create: (name: string, permissions: string[]) => api.post<AdminRole>("/admin/roles", { name, permissions }, staff),
  update: (id: number, name: string, permissions: string[]) => api.put<AdminRole>(`/admin/roles/${id}`, { name, permissions }, staff),
  remove: (id: number) => api.delete<null>(`/admin/roles/${id}`, staff),
};

// ---------------------------------------------------------------------------
// Matrix logic (pure)
// ---------------------------------------------------------------------------

export const permissionGroupLabel = (group: Pick<PermissionGroup, "label_en" | "label_bn">, language: Language): string => (language === "bn" ? group.label_bn || group.label_en : group.label_en);
export const permissionLabel = (item: Pick<PermissionItem, "label_en" | "label_bn" | "name">, language: Language): string => (language === "bn" ? item.label_bn || item.label_en : item.label_en) || item.name;

/** Group order as the API sent it; items inside a group keep their order. Groups with nothing in them are dropped. */
export function groupPermissions(groups: PermissionGroup[]): PermissionGroup[] {
  return groups.filter((g) => g.permissions.length > 0);
}

/**
 * A box is locked when the staff member does not hold the permission and the role does not already have it: the API only
 * checks permissions being added, so taking away one you never held stays possible.
 */
export function isPermissionLocked(permission: string, held: (permission: string) => boolean, original: string[]): boolean {
  return !held(permission) && !original.includes(permission);
}

export type GroupState = "none" | "some" | "all";

/** Select-all state of a group, counting only the boxes that can change (locked ones are skipped). */
export function groupState(group: PermissionGroup, selected: string[], locked: (permission: string) => boolean): GroupState {
  const names = group.permissions.map((p) => p.name).filter((n) => !locked(n));
  const count = names.filter((n) => selected.includes(n)).length;
  if (count === 0) return "none";
  return count === names.length ? "all" : "some";
}

/** Select-all for a group: clears every unlocked box when all are on, otherwise turns them all on. Locked boxes keep their value. */
export function toggleGroup(group: PermissionGroup, selected: string[], locked: (permission: string) => boolean): string[] {
  const names = group.permissions.map((p) => p.name).filter((n) => !locked(n));
  if (names.length === 0) return selected;
  const all = names.every((n) => selected.includes(n));
  return all ? selected.filter((s) => !names.includes(s)) : [...selected, ...names.filter((n) => !selected.includes(n))];
}

export function togglePermission(selected: string[], permission: string): string[] {
  return selected.includes(permission) ? selected.filter((p) => p !== permission) : [...selected, permission];
}

/** Permission names in the order of the catalogue (stable for the request body and for comparing). */
export function orderPermissions(selected: string[], groups: PermissionGroup[]): string[] {
  const known = groups.flatMap((g) => g.permissions.map((p) => p.name));
  return [...known.filter((n) => selected.includes(n)), ...selected.filter((n) => !known.includes(n))];
}

export type RoleFormCheck = { ok: true; name: string } | { ok: false; errors: { name: string } };

export function checkRoleName(name: string): RoleFormCheck {
  const trimmed = name.trim();
  if (!ROLE_NAME_PATTERN.test(trimmed) || trimmed === "super-admin" || trimmed.length > 60) return { ok: false, errors: { name: "Use lowercase letters, digits and dashes (not super-admin)." } };
  return { ok: true, name: trimmed };
}

export type RoleFailure = "in_use" | "protected" | "forbidden_permission" | "forbidden" | "other";

export function classifyRoleError(error: unknown): { kind: RoleFailure; permission?: string } {
  if (error instanceof ApiError) {
    if (error.code === "ROLE_IN_USE") return { kind: "in_use" };
    if (error.code === "ROLE_PROTECTED") return { kind: "protected" };
    if (error.status === 403 || error.code === "FORBIDDEN") {
      const permission = error.errors?.permission;
      return typeof permission === "string" ? { kind: "forbidden_permission", permission } : { kind: "forbidden" };
    }
  }
  return { kind: "other" };
}

export function roleFailureText(failure: { kind: RoleFailure; permission?: string }, language: Language): string | null {
  const bn = language === "bn";
  switch (failure.kind) {
    case "in_use":
      return bn ? "এই রোল এখনও কিছু স্টাফের আছে। আগে তাদের রোল বদলান।" : "Staff still hold this role. Move them to another role first.";
    case "protected":
      return bn ? "এটি বিল্ট-ইন রোল: নাম বদলানো বা মোছা যায় না (সুপার অ্যাডমিন বদলানোই যায় না)।" : "This is a built-in role: it cannot be renamed or deleted (super-admin cannot be changed at all).";
    case "forbidden_permission":
      return bn ? `যে পারমিশন আপনার নিজের নেই তা দেওয়া যায় না: ${failure.permission}` : `You cannot give a permission you do not hold yourself: ${failure.permission}`;
    case "forbidden":
      return bn ? "আপনার নিজের রোল বদলানো যায় না। অন্য কাউকে বলুন।" : "You cannot change a role you hold yourself. Ask someone with another role.";
    default:
      return null;
  }
}
