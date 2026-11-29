"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { ApiError, adminBlockedPhones, firstFieldErrors, localPhone, type BlockedPhone } from "@/lib/api";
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
  useFlash,
  usePagedList,
} from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";

const MAX_REASON = 500;

const formatWhen = (iso: string): string =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso));

export default function AdminBlockedPhonesPage() {
  const { can } = useStaff();
  const toast = useToast();
  const canView = can("orders.view");
  const canManage = can("orders.manage");

  const [dialog, setDialog] = useState<{ entry: BlockedPhone | null } | null>(null);
  const [deleting, setDeleting] = useState<BlockedPhone | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList((page, signal, { sort, filters }) => adminBlockedPhones.list({ q: filters.q, sort, page }), "", canView, { initialSort: "-created_at" });
  const search = list.filters.q ?? "";

  if (!canView) return <NoPermission what="view the blocklist" />;

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await adminBlockedPhones.remove(deleting.id);
      flash(`${localPhone(deleting.phone)} removed from the blocklist.`);
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<BlockedPhone>[] = [
    { key: "phone", header: { en: "Phone", bn: "ফোন" }, sortKey: "phone", cell: (b) => <span className="font-mono font-bold text-slate-900 dark:text-white">{localPhone(b.phone)}</span> },
    { key: "reason", header: { en: "Reason", bn: "কারণ" }, cell: (b) => b.reason ?? <span className="text-slate-400">No reason recorded</span> },
    { key: "added", header: { en: "Added", bn: "যোগ হয়েছে" }, sortKey: "created_at", cell: (b) => <span className="text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(b.created_at)}</span> },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "",
            align: "right" as const,
            cell: (b: BlockedPhone) => (
              <span className="whitespace-nowrap">
                <button onClick={() => setDialog({ entry: b })} className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Edit reason for ${localPhone(b.phone)}`}><Pencil className="w-4 h-4" /></button>
                <button onClick={() => setDeleting(b)} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Remove ${localPhone(b.phone)}`}><Trash2 className="w-4 h-4" /></button>
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeading
        eyebrow={{ en: "Order risk", bn: "অর্ডার ঝুঁকি" }}
        title={{ en: "Blocked Phones", bn: "ব্লক করা ফোন" }}
        subtitle={{ en: "A phone on this list cannot place a cash on delivery order. Online payment is not affected.", bn: "এই তালিকার ফোন দিয়ে ক্যাশ অন ডেলিভারি অর্ডার করা যায় না। অনলাইন পেমেন্টে প্রভাব নেই।" }}
        action={
          canManage && (
            <button onClick={() => setDialog({ entry: null })} className={primaryButton} data-testid="blocked-create">
              <Plus className="w-4 h-4" />
              <span>Block a Phone</span>
            </button>
          )
        }
      />
      <FlashBar message={flashMessage} />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: "Search reason or phone (4+ digits)..." }}
        extra={list.meta ? <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto">{list.meta.total} on the list</span> : undefined}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div data-testid="blocked-table">
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(b) => b.id}
            loading={list.loading}
            sort={list.sort}
            onSortChange={list.setSort}
            meta={list.meta}
            onPage={list.setPage}
            rowProps={(b) => ({ "data-testid": `blocked-row-${localPhone(b.phone)}` })}
            caption="Blocked phones"
            emptyTitle={search ? "No blocked phone matches this search." : "No phone is blocked."}
          />
        </div>
      )}

      {dialog && (
        <BlockedPhoneDialog
          entry={dialog.entry}
          onClose={() => setDialog(null)}
          onSaved={(saved, created) => {
            setDialog(null);
            flash(created ? `${localPhone(saved.phone)} added to the blocklist.` : "Reason saved.");
            list.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog title={`Remove ${localPhone(deleting.phone)}?`} confirmLabel="Remove" busy={busy} onConfirm={() => void remove()} onClose={() => setDeleting(null)}>
          <p>This phone can place cash on delivery orders again.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function BlockedPhoneDialog({ entry, onClose, onSaved }: { entry: BlockedPhone | null; onClose: () => void; onSaved: (saved: BlockedPhone, created: boolean) => void }) {
  const toast = useToast();
  const [phone, setPhone] = useState(entry ? localPhone(entry.phone) : "");
  const [reason, setReason] = useState(entry?.reason ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entry && !phone.trim()) return setErrors({ phone: "Enter the phone number." });
    if (reason.length > MAX_REASON) return setErrors({ reason: `At most ${MAX_REASON} characters.` });
    setErrors({});
    setSaving(true);
    try {
      const saved = entry ? await adminBlockedPhones.updateReason(entry.id, reason) : await adminBlockedPhones.create(phone, reason);
      onSaved(saved, !entry);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
      setSaving(false);
    }
  };

  return (
    <Modal title={entry ? `Reason for ${localPhone(entry.phone)}` : "Block a phone"} subtitle={entry ? "The phone number itself cannot be changed: remove it and add the new one." : "Any Bangladeshi spelling works: 01711223344, +8801711223344."} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate data-testid="blocked-form">
        {!entry && (
          <div>
            <label className={labelClass} htmlFor="bp-phone">Phone *</label>
            <input id="bp-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputClass} font-mono`} />
            <FieldError message={errors.phone} />
          </div>
        )}
        <div>
          <label className={labelClass} htmlFor="bp-reason">Reason</label>
          <textarea id="bp-reason" rows={3} maxLength={MAX_REASON} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Refused three parcels" className={inputClass} />
          <FieldError message={errors.reason} />
        </div>
        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton} data-testid="blocked-save">
            {saving ? "Saving..." : entry ? "Save reason" : "Block phone"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
