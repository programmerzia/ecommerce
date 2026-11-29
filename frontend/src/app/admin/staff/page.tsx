"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, ShieldCheck, } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  MIN_STAFF_PASSWORD,
  adminStaff,
  classifyStaffError,
  emptyStaffForm,
  firstFieldErrors,
  roleLabel,
  sameRoles,
  staffFailureText,
  staffFormToPayload,
  staffToForm,
  type StaffForm,
  type StaffMember,
  type StaffRole,
} from "@/lib/api";
import {
  ConfirmDialog,
  FieldError,
  FlashBar,
  Modal,
  NoPermission,
  PageHeading,
  ghostButton,
  inputClass,
  labelClass,
  primaryButton,
  smallButton,
  useFlash,
  usePagedList,
} from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { useAdminLanguage } from "@/components/admin/i18n";
import { StatusBadge } from "@/components/admin/StatusBadge";

const formatWhen = (iso: string | null): string =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "Never";

export default function AdminStaffPage() {
  const { staff: me, can } = useStaff();
  const bn = useAdminLanguage() === "bn";
  const toast = useToast();
  const canView = can("staff.view");
  const canManage = can("staff.manage");
  const canRoles = can("roles.manage");

  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [dialog, setDialog] = useState<{ member: StaffMember | null } | null>(null);
  const [confirm, setConfirm] = useState<{ member: StaffMember; action: "deactivate" | "activate" } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [flashMessage, flash] = useFlash();

  useEffect(() => {
    if (canView) adminStaff.roles().then(setRoles).catch((e) => toast.error(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView]);

  const list = usePagedList((page, signal, { sort, filters }) => adminStaff.list({ q: filters.q, role: filters.role, isActive: (filters.active ?? "") as "" | "1" | "0", sort, page }), "", canView, { initialSort: "name" });

  if (!canView) return <NoPermission what="view staff" />;

  const changeStatus = async () => {
    if (!confirm) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      const updated = confirm.action === "deactivate" ? await adminStaff.deactivate(confirm.member.id) : await adminStaff.activate(confirm.member.id);
      list.setItems((rows) => rows.map((r) => (r.id === updated.id ? updated : r)));
      flash(`${updated.name} is now ${updated.is_active ? "active" : "deactivated"}.`);
      setConfirm(null);
    } catch (e) {
      const known = staffFailureText(classifyStaffError(e));
      if (known) setConfirmError(known);
      else {
        toast.error(e);
        setConfirm(null);
      }
    } finally {
      setConfirmBusy(false);
    }
  };

  const columns: Column<StaffMember>[] = [
    {
      key: "member",
      header: { en: "Member", bn: "সদস্য" },
      sortKey: "name",
      cell: (m) => (
        <div>
          <p className="font-bold text-slate-900 dark:text-white">
            {m.name} {m.id === me?.id && <span className="text-[10px] font-bold text-emerald-600">(you)</span>}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.email}</p>
          {m.phone && <p className="text-[11px] font-mono text-slate-400">{m.phone}</p>}
        </div>
      ),
    },
    {
      key: "roles",
      header: { en: "Roles", bn: "রোল" },
      cell: (m) => (
        <div className="flex flex-wrap gap-1">
          {m.roles.length === 0 && <span className="text-slate-400">No role</span>}
          {m.roles.map((r) => (
            <span key={r} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              {r === "super-admin" && <ShieldCheck className="w-3 h-3 text-emerald-600" />}
              {roleLabel(r)}
            </span>
          ))}
        </div>
      ),
    },
    { key: "login", header: { en: "Last sign-in", bn: "শেষ সাইন-ইন" }, sortKey: "last_login_at", cell: (m) => <span className="text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(m.last_login_at)}</span> },
    { key: "status", header: { en: "Status", bn: "অবস্থা" }, cell: (m) => <span data-testid={`staff-status-${m.email}`}><StatusBadge status={m.is_active ? "active" : "inactive"} label={m.is_active ? "Active" : "Deactivated"} /></span> },
    {
      key: "actions",
      header: { en: "Actions", bn: "অ্যাকশন" },
      align: "right",
      cell: (m) =>
        canManage || canRoles ? (
          <div className="inline-flex items-center gap-1 whitespace-nowrap">
            {canManage && m.id !== me?.id && (
              <button onClick={() => { setConfirmError(null); setConfirm({ member: m, action: m.is_active ? "deactivate" : "activate" }); }} className={smallButton} data-testid={`staff-toggle-${m.email}`}>
                {m.is_active ? "Deactivate" : "Activate"}
              </button>
            )}
            <button onClick={() => setDialog({ member: m })} className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Edit ${m.name}`} data-testid={`staff-edit-${m.email}`}>
              <Pencil className="w-4 h-4" />
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeading
        eyebrow={{ en: "Access", bn: "অ্যাক্সেস" }}
        title={{ en: "Staff & Roles", bn: "স্টাফ ও রোল" }}
        subtitle={{ en: "Who can sign in to this admin and what they can do. Permissions follow the roles at once.", bn: "কারা এই অ্যাডমিনে সাইন-ইন করতে পারে ও কী করতে পারে। রোল বদলালে পারমিশন সঙ্গে সঙ্গে বদলায়।" }}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {(canRoles || canView) && (
              <Link href="/admin/roles" className={`${smallButton} inline-flex items-center gap-1.5 py-2.5`} data-testid="staff-roles-link">
                <ShieldCheck className="w-4 h-4" /> {bn ? "রোল ও পারমিশন" : "Roles & permissions"}
              </Link>
            )}
            {canManage && (
              <button onClick={() => setDialog({ member: null })} className={primaryButton} data-testid="staff-create">
                <Plus className="w-4 h-4" />
                <span>{bn ? "স্টাফ যোগ করুন" : "Add Staff"}</span>
              </button>
            )}
          </div>
        }
      />
      <FlashBar message={flashMessage} />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Search name or email...", bn: "নাম বা ইমেইল খুঁজুন..." } }}
        selects={[
          { key: "role", label: "Role", allLabel: "All roles", options: roles.map((r) => ({ value: r.name, label: roleLabel(r.name) })) },
          { key: "active", label: "Status", allLabel: "Active and deactivated", options: [{ value: "1", label: "Active" }, { value: "0", label: "Deactivated" }] },
        ]}
        extra={list.meta ? <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{list.meta.total} member{list.meta.total === 1 ? "" : "s"}</span> : undefined}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div data-testid="staff-table">
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(m) => m.id}
            loading={list.loading}
            sort={list.sort}
            onSortChange={list.setSort}
            meta={list.meta}
            onPage={list.setPage}
            rowProps={(m) => ({ "data-testid": `staff-row-${m.email}` })}
            caption="Staff"
            emptyTitle="No staff member matches these filters."
          />
        </div>
      )}

      {dialog && (
        <StaffDialog
          member={dialog.member}
          roles={roles}
          isSelf={dialog.member?.id === me?.id}
          canManage={canManage}
          canRoles={canRoles}
          canGrantSuper={can("roles.manage") && (me?.roles.includes("super-admin") ?? false)}
          onClose={() => setDialog(null)}
          onSaved={(saved, created) => {
            setDialog(null);
            flash(created ? `${saved.name} added.` : `${saved.name} saved.`);
            list.reload();
          }}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.action === "deactivate" ? `Deactivate ${confirm.member.name}?` : `Activate ${confirm.member.name}?`}
          confirmLabel={confirm.action === "deactivate" ? "Deactivate" : "Activate"}
          danger={confirm.action === "deactivate"}
          busy={confirmBusy}
          onConfirm={() => void changeStatus()}
          onClose={() => setConfirm(null)}
        >
          {confirm.action === "deactivate" ? <p>They are signed out everywhere and cannot sign in until you activate them again.</p> : <p>They can sign in again with their current password.</p>}
          {confirmError && <p className="text-rose-600 dark:text-rose-400 font-bold" role="alert" data-testid="staff-error">{confirmError}</p>}
        </ConfirmDialog>
      )}
    </div>
  );
}

function StaffDialog({
  member,
  roles,
  isSelf,
  canManage,
  canRoles,
  canGrantSuper,
  onClose,
  onSaved,
}: {
  member: StaffMember | null;
  roles: StaffRole[];
  isSelf: boolean;
  canManage: boolean;
  canRoles: boolean;
  canGrantSuper: boolean;
  onClose: () => void;
  onSaved: (saved: StaffMember, created: boolean) => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<StaffForm>(() => (member ? staffToForm(member) : emptyStaffForm()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof StaffForm>(key: K, value: StaffForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const rolesLocked = !canRoles || isSelf;
  const toggleRole = (name: string) => set("roles", form.roles.includes(name) ? form.roles.filter((r) => r !== name) : [...form.roles, name]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const result = staffFormToPayload(form, member, canRoles);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setSaving(true);
    try {
      let saved: StaffMember;
      if (!member) {
        saved = await adminStaff.create(result.payload);
      } else {
        saved = Object.keys(result.payload).length > 0 && canManage ? await adminStaff.update(member.id, result.payload) : member;
        if (canRoles && !isSelf && !sameRoles(form.roles, member.roles)) saved = await adminStaff.setRoles(member.id, form.roles);
      }
      onSaved(saved, !member);
    } catch (err) {
      const known = staffFailureText(classifyStaffError(err));
      if (known) setBanner(known);
      else if (err instanceof ApiError && err.code === "VALIDATION_FAILED") setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
      setSaving(false);
    }
  };

  return (
    <Modal title={member ? `Edit ${member.name}` : "Add staff member"} subtitle={member ? "A new password signs the member out everywhere." : `The password needs at least ${MIN_STAFF_PASSWORD} characters.`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate data-testid="staff-form">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="st-name">Name *</label>
            <input id="st-name" value={form.name} onChange={(e) => set("name", e.target.value)} disabled={!canManage} className={inputClass} />
            <FieldError message={errors.name} />
          </div>
          <div>
            <label className={labelClass} htmlFor="st-email">Email *</label>
            <input id="st-email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} disabled={!canManage} className={inputClass} />
            <FieldError message={errors.email} />
          </div>
          <div>
            <label className={labelClass} htmlFor="st-phone">Phone</label>
            <input id="st-phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} disabled={!canManage} className={`${inputClass} font-mono`} />
            <FieldError message={errors.phone} />
          </div>
          {canManage && (
            <div>
              <label className={labelClass} htmlFor="st-password">{member ? "New password" : "Password *"}</label>
              <input id="st-password" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} placeholder={member ? "Leave blank to keep" : ""} className={inputClass} />
              <FieldError message={errors.password} />
            </div>
          )}
        </div>

        {canRoles && (
          <fieldset className="space-y-2">
            <legend className={labelClass}>Roles</legend>
            {isSelf && <p className="text-[11px] text-slate-500 dark:text-slate-400">You cannot change your own roles.</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {roles.map((r) => {
                const needsSuper = r.name === "super-admin" && !canGrantSuper;
                return (
                  <label key={r.name} className={`flex items-start gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 ${rolesLocked || needsSuper ? "opacity-60" : "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"}`} title={needsSuper ? "Only a super admin can grant this role" : undefined}>
                    <input type="checkbox" checked={form.roles.includes(r.name)} disabled={rolesLocked || (needsSuper && !form.roles.includes(r.name))} onChange={() => toggleRole(r.name)} className="mt-0.5 accent-emerald-600" data-testid={`role-${r.name}`} />
                    <span>
                      <span className="font-bold block">{roleLabel(r.name)}</span>
                      <span className="text-[10px] text-slate-400">{r.permissions.length} permissions</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <FieldError message={errors.roles} />
          </fieldset>
        )}

        {banner && (
          <p className="text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl px-3 py-2" role="alert" data-testid="staff-error">
            {banner}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton} data-testid="staff-save">
            {saving ? "Saving..." : member ? "Save" : "Add member"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
