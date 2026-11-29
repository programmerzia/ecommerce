"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { adminSystem, ApiError, firstFieldErrors, formatMoney, parseTakaToPoisha, poishaToTakaText, serializeError, type AdminDeliveryZone, type SerializedApiError } from "@/lib/api";
import { FieldError, FlashBar, Modal, NoPermission, PageHeading, ghostButton, inputClass, labelClass, primaryButton, smallButton, useFlash } from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";

export default function AdminDeliveryZonesPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const bn = language === "bn";
  const canView = can("delivery-zones.view");
  const canManage = can("delivery-zones.manage");

  const [zones, setZones] = useState<AdminDeliveryZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [editing, setEditing] = useState<AdminDeliveryZone | null>(null);
  const [flashMessage, flash] = useFlash();

  const load = useCallback(() => {
    setLoading(true);
    adminSystem
      .zones()
      .then((z) => {
        setZones(z);
        setError(null);
      })
      .catch((e) => setError(serializeError(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (canView) load();
  }, [canView, load]);

  if (!canView) return <NoPermission what="view delivery zones" />;

  const columns: Column<AdminDeliveryZone>[] = [
    {
      key: "zone",
      header: { en: "Zone", bn: "জোন" },
      cell: (z) => (
        <div>
          <p className="font-bold text-slate-900 dark:text-white">{bn ? z.name_bn : z.name_en}</p>
          <p className="text-[11px] text-slate-500 font-mono">{z.code}</p>
        </div>
      ),
    },
    { key: "fee", header: { en: "Delivery fee", bn: "ডেলিভারি ফি" }, align: "right", cell: (z) => <span className="font-mono font-bold">{formatMoney(z.base_fee, bn ? "bn" : "en")}</span> },
    { key: "eta", header: { en: "Delivery time", bn: "সময়" }, cell: (z) => (z.eta_days.min === z.eta_days.max ? `${z.eta_days.min}` : `${z.eta_days.min}–${z.eta_days.max}`) + (bn ? " দিন" : " days") },
    { key: "cod", header: { en: "Cash on delivery", bn: "ক্যাশ অন ডেলিভারি" }, cell: (z) => <StatusBadge status={z.cod_available ? "yes" : "disabled"} label={z.cod_available ? (bn ? "চালু" : "Available") : bn ? "বন্ধ" : "Not available"} /> },
    { key: "status", header: { en: "Status", bn: "অবস্থা" }, cell: (z) => <StatusBadge status={z.is_active ? "active" : "inactive"} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (z) =>
        canManage ? (
          <button type="button" onClick={() => setEditing(z)} className={`${smallButton} inline-flex items-center gap-1`} aria-label={`Edit ${z.name_en}`}>
            <Pencil className="w-3 h-3" /> {bn ? "সম্পাদনা" : "Edit"}
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeading
        eyebrow={bn ? "সিস্টেম" : "System"}
        title={bn ? "ডেলিভারি জোন" : "Delivery zones"}
        subtitle={bn ? "তিনটি জোনের ডেলিভারি ফি, সময় ও ক্যাশ অন ডেলিভারি। চেকআউটে এই মানই ব্যবহার হয়।" : "Fee, delivery time and cash on delivery for the three zones. Checkout reads these values."}
      />
      <FlashBar message={flashMessage} />
      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : (
        <DataTable columns={columns} rows={zones} rowKey={(z) => z.id} loading={loading} caption="Delivery zones" skeletonRows={3} emptyTitle={{ en: "No delivery zones", bn: "কোনো ডেলিভারি জোন নেই" }} />
      )}
      {editing && (
        <ZoneDialog
          zone={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            flash(bn ? "জোন হালনাগাদ হয়েছে" : "Zone updated");
            load();
          }}
        />
      )}
    </div>
  );
}

function ZoneDialog({ zone, onClose, onSaved }: { zone: AdminDeliveryZone; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { language } = useLocale();
  const bn = language === "bn";
  const [fee, setFee] = useState(poishaToTakaText(zone.base_fee.amount));
  const [etaMin, setEtaMin] = useState(String(zone.eta_days.min));
  const [etaMax, setEtaMax] = useState(String(zone.eta_days.max));
  const [cod, setCod] = useState(zone.cod_available);
  const [active, setActive] = useState(zone.is_active);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    const poisha = parseTakaToPoisha(fee);
    if (poisha === null || poisha > 1_000_000) found.base_fee = "Enter an amount in taka up to 10,000, e.g. 60 or 120.50.";
    const min = Number(etaMin);
    const max = Number(etaMax);
    if (!/^\d+$/.test(etaMin) || min > 30) found.eta_min_days = "Whole days, 0 to 30.";
    if (!/^\d+$/.test(etaMax) || max > 60) found.eta_max_days = "Whole days, 0 to 60.";
    else if (!found.eta_min_days && max < min) found.eta_max_days = "The latest day cannot be before the earliest.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await adminSystem.updateZone(zone.id, { base_fee: poisha!, eta_min_days: min, eta_max_days: max, cod_available: cod, is_active: active });
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`${zone.name_en}`} subtitle={zone.code} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate>
        <div>
          <label className={labelClass} htmlFor="zone-fee">{bn ? "ডেলিভারি ফি (টাকা)" : "Delivery fee (taka)"}</label>
          <input id="zone-fee" inputMode="decimal" className={inputClass} value={fee} onChange={(e) => setFee(e.target.value)} />
          <FieldError message={errors.base_fee} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="zone-min">{bn ? "সর্বনিম্ন দিন" : "Earliest (days)"}</label>
            <input id="zone-min" inputMode="numeric" className={inputClass} value={etaMin} onChange={(e) => setEtaMin(e.target.value)} />
            <FieldError message={errors.eta_min_days} />
          </div>
          <div>
            <label className={labelClass} htmlFor="zone-max">{bn ? "সর্বোচ্চ দিন" : "Latest (days)"}</label>
            <input id="zone-max" inputMode="numeric" className={inputClass} value={etaMax} onChange={(e) => setEtaMax(e.target.value)} />
            <FieldError message={errors.eta_max_days} />
          </div>
        </div>
        <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={cod} onChange={(e) => setCod(e.target.checked)} className="accent-emerald-600" />
          {bn ? "এই জোনে ক্যাশ অন ডেলিভারি চালু" : "Cash on delivery available in this zone"}
        </label>
        <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-emerald-600" />
          {bn ? "জোন সক্রিয়" : "Zone active (customers can order here)"}
        </label>
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{bn ? "বাতিল" : "Cancel"}</button>
          <button type="submit" disabled={busy} className={primaryButton}>{busy ? "..." : bn ? "সংরক্ষণ" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
