"use client";

/**
 * BulkAdjustDialog: one signed change per selected variant (+5, -3) and one reason for all, sent as a single bulk call with an
 * Idempotency-Key bound to the exact items (a retry of the same body replays, an edit gets a new key). The API tries each
 * variant on its own; the answer is handed to `onDone` as a summary so the page can show the per-item result.
 */

import React, { useRef, useState } from "react";
import { useToast } from "@/components/common/ToastProvider";
import { buildBulkAdjustItems, createAttemptKeys, inventoryTools, summariseBulk, type AdminInventoryRow, type BulkSummary } from "@/lib/api";
import { Modal, FieldError, ghostButton, inputClass, labelClass, primaryButton } from "./ui";
import { useAdminLanguage } from "./i18n";

const REASONS = ["Physical Warehouse Cycle Count Correction", "Damaged Unit / Transit Loss", "Customer Return Inspected & Restocked", "Supplier Restock Shipment"];

export function BulkAdjustDialog({ rows, onClose, onDone }: { rows: AdminInventoryRow[]; onClose: () => void; onDone: (summary: BulkSummary) => void }) {
  const bn = useAdminLanguage() === "bn";
  const toast = useToast();
  const [changes, setChanges] = useState<Record<number, string>>({});
  const [reason, setReason] = useState(REASONS[0]);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const keys = useRef(createAttemptKeys());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const built = buildBulkAdjustItems(rows.map((r) => ({ variantId: r.variant_id, changeText: changes[r.variant_id] ?? "" })), reason);
    setErrors(built.errors);
    setReasonError(built.reasonError);
    if (Object.keys(built.errors).length > 0 || built.reasonError || built.items.length === 0) return;
    setBusy(true);
    try {
      const res = await inventoryTools.bulkAdjust(built.items, keys.current.keyFor(built.items));
      keys.current.reset();
      onDone(summariseBulk(res, (id) => rows.find((r) => r.variant_id === Number(id))?.sku ?? String(id)));
    } catch (err) {
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={bn ? "নির্বাচিত স্টক সমন্বয়" : "Adjust selected stock"} subtitle={bn ? "প্রতিটির পরিবর্তন লিখুন: +৫ যোগ, -৩ বাদ।" : "Type the change for each: +5 adds, -3 removes. A decrease cannot go below what is reserved."} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="space-y-4 text-xs" data-testid="bulk-adjust">
        <div className="max-h-72 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((r) => (
            <div key={r.variant_id} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-mono font-bold text-slate-900 dark:text-white">{r.sku}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{r.product_name_en} · {r.on_hand} {bn ? "হাতে" : "on hand"}, {r.reserved} {bn ? "রিজার্ভ" : "reserved"}</p>
              </div>
              <div className="w-28">
                <input aria-label={`Change for ${r.sku}`} inputMode="numeric" value={changes[r.variant_id] ?? ""} onChange={(e) => setChanges((c) => ({ ...c, [r.variant_id]: e.target.value }))} placeholder="+5 / -3" className={`${inputClass} font-mono text-right`} data-testid={`bulk-change-${r.sku}`} />
                <FieldError message={errors[r.variant_id]} />
              </div>
            </div>
          ))}
        </div>
        <div>
          <label className={labelClass} htmlFor="ba-reason">{bn ? "অডিট লগের কারণ" : "Audit log reason"}</label>
          <input id="ba-reason" list="ba-reasons" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className={inputClass} />
          <datalist id="ba-reasons">{REASONS.map((r) => <option key={r} value={r} />)}</datalist>
          <FieldError message={reasonError} />
        </div>
        <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{bn ? "বাতিল" : "Cancel"}</button>
          <button type="submit" disabled={busy} className={primaryButton} data-testid="bulk-adjust-submit">{busy ? (bn ? "সংরক্ষণ হচ্ছে..." : "Applying...") : bn ? "প্রয়োগ করুন" : `Apply to ${rows.length}`}</button>
        </div>
      </form>
    </Modal>
  );
}
