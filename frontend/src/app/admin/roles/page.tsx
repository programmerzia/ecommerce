"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { ConfirmDialog, FieldError, FlashBar, Modal, NoPermission, PageHeading, ghostButton, inputClass, labelClass, primaryButton, smallButton, useFlash } from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import {
  adminRoles,
  checkRoleName,
  classifyRoleError,
  groupPermissions,
  groupState,
  isPermissionLocked,
  orderPermissions,
  permissionGroupLabel,
  permissionLabel,
  roleFailureText,
  roleLabel,
  serializeError,
  toggleGroup,
  togglePermission,
  type AdminRole,
  type PermissionGroup,
  type SerializedApiError,
} from "@/lib/api";

/** Roles and the permission matrix. Viewing needs staff.view (the API), changing needs roles.manage. */
export default function AdminRolesPage() {
  const { can, staff: me } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const canView = can("staff.view") || can("roles.manage");
  const canManage = can("roles.manage");

  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [groups, setGroups] = useState<PermissionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [editing, setEditing] = useState<{ role: AdminRole | null } | null>(null);
  const [deleting, setDeleting] = useState<AdminRole | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [flashMessage, flash] = useFlash();

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([adminRoles.list(), adminRoles.permissions()])
      .then(([r, g]) => {
        setRoles(r);
        setGroups(groupPermissions(g));
        setError(null);
      })
      .catch((e) => setError(serializeError(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (canView) load();
  }, [canView, load]);

  if (!canView) return <NoPermission what="view roles" />;

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await adminRoles.remove(deleting.id);
      flash(bn ? `"${deleting.name}" মোছা হয়েছে।` : `Role "${deleting.name}" deleted.`);
      setDeleting(null);
      load();
    } catch (e) {
      const text = roleFailureText(classifyRoleError(e), language);
      if (text) setDeleteError(text);
      else {
        toast.error(e);
        setDeleting(null);
      }
    } finally {
      setDeleteBusy(false);
    }
  };

  const columns: Column<AdminRole>[] = [
    {
      key: "role",
      header: { en: "Role", bn: "রোল" },
      cell: (r) => (
        <div className="flex items-center gap-2">
          {r.name === "super-admin" ? <ShieldCheck className="w-4 h-4 text-emerald-600" /> : r.is_built_in ? <Lock className="w-3.5 h-3.5 text-slate-400" aria-label={bn ? "বিল্ট-ইন" : "Built-in"} /> : null}
          <div>
            <p className="font-bold text-slate-900 dark:text-white">{roleLabel(r.name)}</p>
            <p className="text-[11px] font-mono text-slate-400">{r.name}</p>
          </div>
        </div>
      ),
    },
    { key: "built-in", header: { en: "Type", bn: "ধরন" }, cell: (r) => <span className="text-[11px]">{r.is_built_in ? (bn ? "বিল্ট-ইন" : "Built-in") : bn ? "কাস্টম" : "Custom"}</span> },
    { key: "staff", header: { en: "Staff", bn: "স্টাফ" }, align: "right", cell: (r) => <span className="font-mono">{r.staff_count}</span> },
    { key: "perms", header: { en: "Permissions", bn: "পারমিশন" }, align: "right", cell: (r) => <span className="font-mono">{r.permissions.length}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (r) => (
        <div className="inline-flex items-center gap-1 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => setEditing({ role: r })} className={`${smallButton} inline-flex items-center gap-1`} data-testid={`role-open-${r.name}`}>
            <Pencil className="w-3 h-3" /> {canManage && r.name !== "super-admin" ? (bn ? "সম্পাদনা" : "Edit") : bn ? "দেখুন" : "View"}
          </button>
          {canManage && !r.is_built_in && (
            <button type="button" onClick={() => { setDeleteError(null); setDeleting(r); }} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Delete ${r.name}`} data-testid={`role-delete-${r.name}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <Link href="/admin/staff" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
        <ArrowLeft className="w-4 h-4" /> {bn ? "স্টাফ" : "Staff"}
      </Link>
      <PageHeading
        eyebrow={bn ? "অ্যাক্সেস" : "Access"}
        title={bn ? "রোল ও পারমিশন" : "Roles & permissions"}
        subtitle={bn ? "প্রতিটি রোল কী করতে পারে। বদল সঙ্গে সঙ্গে কার্যকর হয়।" : "What each role can do. Changes apply at once. You can only give a permission you hold yourself."}
        action={
          canManage && (
            <button onClick={() => setEditing({ role: null })} className={primaryButton} data-testid="role-create">
              <Plus className="w-4 h-4" /> <span>{bn ? "নতুন রোল" : "New role"}</span>
            </button>
          )
        }
      />
      <FlashBar message={flashMessage} />

      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : (
        <div data-testid="roles-table">
          <DataTable
            columns={columns}
            rows={roles}
            rowKey={(r) => r.id}
            loading={loading}
            onRowClick={(r) => setEditing({ role: r })}
            rowProps={(r) => ({ "data-testid": `role-row-${r.name}` })}
            caption={{ en: "Roles", bn: "রোল" }}
            emptyTitle={{ en: "No roles yet", bn: "এখনও কোনো রোল নেই" }}
          />
        </div>
      )}

      {editing && (
        <RoleDialog
          role={editing.role}
          groups={groups}
          canManage={canManage}
          held={(permission) => can(permission)}
          holdsRole={editing.role ? (me?.roles.includes(editing.role.name) ?? false) : false}
          onClose={() => setEditing(null)}
          onSaved={(saved, created) => {
            setEditing(null);
            flash(bn ? `"${saved.name}" সংরক্ষিত।` : created ? `Role "${saved.name}" created.` : `Role "${saved.name}" saved.`);
            load();
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog title={bn ? `"${deleting.name}" মুছবেন?` : `Delete "${deleting.name}"?`} confirmLabel={bn ? "মুছুন" : "Delete role"} busy={deleteBusy} onConfirm={() => void confirmDelete()} onClose={() => setDeleting(null)}>
          <p>{bn ? "রোলটি স্থায়ীভাবে মুছে যাবে। কোনো স্টাফের কাছে থাকলে মোছা যাবে না।" : "The role is removed for good. It cannot be deleted while staff still hold it."}</p>
          {deleteError && <p role="alert" className="text-rose-700 dark:text-rose-400 font-bold" data-testid="role-delete-error">{deleteError}</p>}
        </ConfirmDialog>
      )}
    </div>
  );
}

function RoleDialog({
  role,
  groups,
  canManage,
  held,
  holdsRole,
  onClose,
  onSaved,
}: {
  role: AdminRole | null;
  groups: PermissionGroup[];
  canManage: boolean;
  held: (permission: string) => boolean;
  holdsRole: boolean;
  onClose: () => void;
  onSaved: (role: AdminRole, created: boolean) => void;
}) {
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const original = role?.permissions ?? [];
  const [name, setName] = useState(role?.name ?? "");
  const [selected, setSelected] = useState<string[]>(original);
  const [errors, setErrors] = useState<{ name?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const protectedRole = role?.name === "super-admin";
  // Read-only: no roles.manage, the super-admin role, or a role the staff member holds themselves (the API refuses all three).
  const readOnly = !canManage || protectedRole || holdsRole;
  const locked = (permission: string) => isPermissionLocked(permission, held, original);
  const nameLocked = Boolean(role?.is_built_in);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const checked = checkRoleName(name);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    setFormError(null);
    setBusy(true);
    try {
      const permissions = orderPermissions(selected, groups);
      const saved = role ? await adminRoles.update(role.id, checked.name, permissions) : await adminRoles.create(checked.name, permissions);
      onSaved(saved, !role);
    } catch (err) {
      const text = roleFailureText(classifyRoleError(err), language);
      if (text) setFormError(text);
      else if (serializeError(err).code === "VALIDATION_FAILED") setFormError(serializeError(err).message);
      else toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={role ? (bn ? `রোল: ${role.name}` : `Role: ${role.name}`) : bn ? "নতুন রোল" : "New role"} subtitle={readOnly && role ? (protectedRole ? (bn ? "সুপার অ্যাডমিন বদলানো যায় না।" : "The super-admin role cannot be changed.") : holdsRole ? (bn ? "আপনার নিজের রোল বদলানো যায় না।" : "You hold this role, so you cannot change it.") : undefined) : undefined} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="space-y-4 text-xs" data-testid="role-form">
        <div>
          <label className={labelClass} htmlFor="role-name">{bn ? "নাম" : "Name"}</label>
          <input id="role-name" value={name} onChange={(e) => setName(e.target.value)} disabled={readOnly || nameLocked} placeholder="order-packer" className={`${inputClass} font-mono`} />
          {nameLocked && <p className="text-[11px] text-slate-400 mt-1">{bn ? "বিল্ট-ইন রোলের নাম বদলানো যায় না।" : "A built-in role keeps its name."}</p>}
          <FieldError message={errors.name} />
        </div>

        <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1" data-testid="permission-matrix">
          {groups.map((group) => {
            const state = groupState(group, selected, locked);
            const allLocked = group.permissions.every((p) => locked(p.name));
            return (
              <fieldset key={group.module} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                <legend className="px-1 flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={state === "all"}
                      ref={(el) => { if (el) el.indeterminate = state === "some"; }}
                      onChange={() => setSelected(toggleGroup(group, selected, locked))}
                      disabled={readOnly || allLocked}
                      aria-label={`${bn ? "সব নির্বাচন" : "Select all"}: ${permissionGroupLabel(group, language)}`}
                      className="accent-emerald-600"
                      data-testid={`group-${group.module}`}
                    />
                    {permissionGroupLabel(group, language)}
                  </label>
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                  {group.permissions.map((p) => {
                    const isLocked = locked(p.name);
                    return (
                      <label key={p.name} className={`inline-flex items-start gap-2 ${isLocked ? "opacity-60" : ""}`} title={isLocked ? (bn ? "এই পারমিশন আপনার নেই, তাই দিতে পারবেন না" : "You do not hold this permission, so you cannot give it") : p.name}>
                        <input type="checkbox" checked={selected.includes(p.name)} onChange={() => setSelected(togglePermission(selected, p.name))} disabled={readOnly || isLocked} className="accent-emerald-600 mt-0.5" data-testid={`perm-${p.name}`} />
                        <span>
                          {permissionLabel(p, language)} <span className="font-mono text-[10px] text-slate-400">{p.name}</span>
                          {isLocked && <span className="block text-[10px] text-amber-700 dark:text-amber-400">{bn ? "আপনার এই পারমিশন নেই" : "You do not hold this permission"}</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>

        {formError && <p role="alert" className="text-rose-700 dark:text-rose-400 font-bold" data-testid="role-error">{formError}</p>}

        <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{readOnly ? (bn ? "বন্ধ করুন" : "Close") : bn ? "বাতিল" : "Cancel"}</button>
          {!readOnly && (
            <button type="submit" disabled={busy} className={primaryButton} data-testid="role-save">
              {busy ? (bn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : role ? (bn ? "সংরক্ষণ" : "Save role") : bn ? "রোল তৈরি" : "Create role"}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
