"use client";

import React, { useState } from "react";
import { PhoneOff, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
  Pager,
  cardClass,
  filterInputClass,
  ghostButton,
  inputClass,
  labelClass,
  primaryButton,
  useDebounced,
  useFlash,
  usePagedList,
} from "@/components/admin/ui";

const MAX_REASON = 500;

const formatWhen = (iso: string): string =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso));

export default function AdminBlockedPhonesPage() {
  const { can } = useStaff();
  const toast = useToast();
  const canView = can("orders.view");
  const canManage = can("orders.manage");

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput);
  const [dialog, setDialog] = useState<{ entry: BlockedPhone | null } | null>(null);
  const [deleting, setDeleting] = useState<BlockedPhone | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList((page) => adminBlockedPhones.list({ q: search, page }), search, canView);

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

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeading
        eyebrow="Order risk"
        title="Blocked Phones"
        subtitle="A phone on this list cannot place a cash on delivery order. Online payment is not affected."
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

      <div className={`${cardClass} p-4 flex items-center gap-3`}>
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" placeholder="Search reason or phone (4+ digits)..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search blocked phones" className={`${filterInputClass} w-full pl-9`} />
        </div>
        {list.meta && <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto">{list.meta.total} on the list</span>}
      </div>

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300" data-testid="blocked-table">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Phone</th>
                  <th className="py-3.5 px-4">Reason</th>
                  <th className="py-3.5 px-4">Added</th>
                  {canManage && <th className="py-3.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/80 ${list.loading ? "opacity-60" : ""}`}>
                {list.items.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition" data-testid={`blocked-row-${localPhone(b.phone)}`}>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">{localPhone(b.phone)}</td>
                    <td className="py-3 px-4">{b.reason ?? <span className="text-slate-400">No reason recorded</span>}</td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(b.created_at)}</td>
                    {canManage && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button onClick={() => setDialog({ entry: b })} className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Edit reason for ${localPhone(b.phone)}`}><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => setDeleting(b)} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Remove ${localPhone(b.phone)}`}><Trash2 className="w-4 h-4" /></button>
                      </td>
                    )}
                  </tr>
                ))}
                {!list.loading && list.items.length === 0 && (
                  <tr>
                    <td colSpan={canManage ? 4 : 3} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      <PhoneOff className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                      {search ? "No blocked phone matches this search." : "No phone is blocked."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pager meta={list.meta} loading={list.loading} onPage={list.setPage} />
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
