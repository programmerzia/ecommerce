"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { adminTaxonomy, ApiError, ATTRIBUTE_DISPLAY_TYPES, firstFieldErrors, serializeError, SWATCH_HEX, type AdminAttribute, type SerializedApiError } from "@/lib/api";
import { ConfirmDialog, FieldError, FlashBar, Modal, NoPermission, PageHeading, cardClass, ghostButton, inputClass, labelClass, primaryButton, smallButton, useFlash } from "@/components/admin/ui";
import { EmptyState } from "@/components/admin/EmptyState";
import { StatusBadge } from "@/components/admin/StatusBadge";

type Value = AdminAttribute["values"][number];

export default function AdminAttributesPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const canView = can("catalog.view");
  const canManage = can("catalog.manage");

  const [attributes, setAttributes] = useState<AdminAttribute[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [attrDialog, setAttrDialog] = useState<{ attribute: AdminAttribute | null } | null>(null);
  const [valueDialog, setValueDialog] = useState<{ attribute: AdminAttribute; value: Value | null } | null>(null);
  const [deleting, setDeleting] = useState<{ attribute: AdminAttribute; value: Value | null } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const load = useCallback(() => {
    setLoading(true);
    adminTaxonomy
      .attributes(1, 100)
      .then((r) => {
        setAttributes(r.items);
        setError(null);
      })
      .catch((e) => setError(serializeError(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (canView) load();
  }, [canView, load]);

  if (!canView) return <NoPermission what="view attributes" />;

  const move = async (attribute: AdminAttribute, valueId: number, direction: "up" | "down") => {
    const values = [...attribute.values].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id);
    const from = values.findIndex((v) => v.id === valueId);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from < 0 || to < 0 || to >= values.length) return;
    [values[from], values[to]] = [values[to], values[from]];
    try {
      // The API orders values by `sort_order`: renumber the two that swapped places.
      await Promise.all([from, to].map((i) => adminTaxonomy.updateValue(attribute.id, values[i].id, { sort_order: i })));
      load();
    } catch (e) {
      toast.error(e);
      load();
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    setDeleteError(null);
    try {
      if (deleting.value) await adminTaxonomy.deleteValue(deleting.attribute.id, deleting.value.id);
      else await adminTaxonomy.deleteAttribute(deleting.attribute.id);
      flash(bn ? "মুছে ফেলা হয়েছে" : "Deleted");
      setDeleting(null);
      load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setDeleteError(e.message);
      else toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeading
        eyebrow={bn ? "ক্যাটালগ" : "Catalog"}
        title={bn ? "অ্যাট্রিবিউট" : "Attributes"}
        subtitle={bn ? "রঙ, সাইজ ইত্যাদি অপশন ও তাদের মান। ভ্যারিয়েন্ট এগুলো দিয়ে আলাদা হয়।" : "Options like colour and size, and their values. Variants differ by them."}
        action={
          canManage && (
            <button onClick={() => setAttrDialog({ attribute: null })} className={primaryButton} data-testid="attribute-create">
              <Plus className="w-4 h-4" />
              <span>{bn ? "নতুন অ্যাট্রিবিউট" : "New attribute"}</span>
            </button>
          )
        }
      />
      <FlashBar message={flashMessage} />

      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : loading && attributes.length === 0 ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />
      ) : attributes.length === 0 ? (
        <div className={cardClass}>
          <EmptyState icon={<SlidersHorizontal className="w-10 h-10" />} title={{ en: "No attributes yet", bn: "এখনও কোনো অ্যাট্রিবিউট নেই" }} />
        </div>
      ) : (
        <div className="space-y-4">
          {attributes.map((attribute) => {
            const values = [...attribute.values].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id);
            return (
              <section key={attribute.id} className={`${cardClass} p-5 space-y-3`} data-testid="attribute-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-extrabold text-slate-900 dark:text-white text-sm">
                      {attribute.name_en} <span className="font-bengali font-medium text-slate-500">· {attribute.name_bn}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{attribute.code}</span> · <StatusBadge status={attribute.display_type} label={attribute.display_type === "swatch" ? "Colour swatch" : "Text"} />
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex gap-1.5">
                      <button type="button" className={`${smallButton} inline-flex items-center gap-1`} onClick={() => setValueDialog({ attribute, value: null })}>
                        <Plus className="w-3 h-3" /> {bn ? "মান" : "Value"}
                      </button>
                      <button type="button" className={`${smallButton} inline-flex items-center gap-1`} onClick={() => setAttrDialog({ attribute })} aria-label={`Edit ${attribute.name_en}`}>
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button type="button" className={`${smallButton} text-red-600`} onClick={() => { setDeleteError(null); setDeleting({ attribute, value: null }); }} aria-label={`Delete ${attribute.name_en}`}>
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {values.length === 0 ? (
                  <p className="text-xs text-slate-400">{bn ? "কোনো মান নেই।" : "No values yet."}</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {values.map((v, i) => (
                      <li key={v.id} className="py-2 flex items-center gap-3">
                        {attribute.display_type === "swatch" && <span className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 shrink-0" style={{ backgroundColor: v.swatch_hex ?? "transparent" }} aria-hidden="true" />}
                        <span className="font-bold text-slate-800 dark:text-slate-200">{v.value_en}</span>
                        <span className="font-bengali text-slate-500">{v.value_bn}</span>
                        {v.swatch_hex && <span className="font-mono text-[10px] text-slate-400">{v.swatch_hex}</span>}
                        {canManage && (
                          <div className="ml-auto flex gap-1">
                            <button type="button" disabled={i === 0} onClick={() => void move(attribute, v.id, "up")} aria-label="Move up" className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30"><ArrowUp className="w-3 h-3" /></button>
                            <button type="button" disabled={i === values.length - 1} onClick={() => void move(attribute, v.id, "down")} aria-label="Move down" className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30"><ArrowDown className="w-3 h-3" /></button>
                            <button type="button" onClick={() => setValueDialog({ attribute, value: v })} aria-label={`Edit ${v.value_en}`} className="p-1 rounded border border-slate-200 dark:border-slate-700"><Pencil className="w-3 h-3" /></button>
                            <button type="button" onClick={() => { setDeleteError(null); setDeleting({ attribute, value: v }); }} aria-label={`Delete ${v.value_en}`} className="p-1 rounded border border-red-200 dark:border-red-900 text-red-600"><Trash2 className="w-3 h-3" /></button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {attrDialog && <AttributeDialog attribute={attrDialog.attribute} onClose={() => setAttrDialog(null)} onSaved={(m) => { setAttrDialog(null); flash(m); load(); }} />}
      {valueDialog && <ValueDialog attribute={valueDialog.attribute} value={valueDialog.value} onClose={() => setValueDialog(null)} onSaved={(m) => { setValueDialog(null); flash(m); load(); }} />}
      {deleting && (
        <ConfirmDialog title={deleting.value ? (bn ? "মান মুছবেন?" : "Delete this value?") : bn ? "অ্যাট্রিবিউট মুছবেন?" : "Delete this attribute?"} confirmLabel={bn ? "মুছুন" : "Delete"} busy={busy} onConfirm={confirmDelete} onClose={() => setDeleting(null)}>
          <p><strong>{deleting.value ? deleting.value.value_en : deleting.attribute.name_en}</strong> {bn ? "মুছে ফেলা হবে।" : "will be deleted."}</p>
          {deleteError && <p className="text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2" role="alert">{deleteError}</p>}
        </ConfirmDialog>
      )}
    </div>
  );
}

function AttributeDialog({ attribute, onClose, onSaved }: { attribute: AdminAttribute | null; onClose: () => void; onSaved: (message: string) => void }) {
  const toast = useToast();
  const { language } = useLocale();
  const bn = language === "bn";
  const [code, setCode] = useState(attribute?.code ?? "");
  const [nameEn, setNameEn] = useState(attribute?.name_en ?? "");
  const [nameBn, setNameBn] = useState(attribute?.name_bn ?? "");
  const [displayType, setDisplayType] = useState(attribute?.display_type ?? "text");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!/^[a-z][a-z0-9_]*$/.test(code)) found.code = "Start with a lowercase letter; use lowercase letters, digits and underscores.";
    if (!nameEn.trim()) found.name_en = "Enter the English name.";
    if (!nameBn.trim()) found.name_bn = "Enter the Bangla name.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = { code, name_en: nameEn.trim(), name_bn: nameBn.trim(), display_type: displayType };
      if (attribute) await adminTaxonomy.updateAttribute(attribute.id, payload);
      else await adminTaxonomy.createAttribute(payload);
      onSaved(attribute ? (bn ? "অ্যাট্রিবিউট হালনাগাদ হয়েছে" : "Attribute updated") : bn ? "অ্যাট্রিবিউট তৈরি হয়েছে" : "Attribute created");
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={attribute ? (bn ? "অ্যাট্রিবিউট সম্পাদনা" : "Edit attribute") : bn ? "নতুন অ্যাট্রিবিউট" : "New attribute"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="attr-name-en">Name (English)</label>
            <input id="attr-name-en" className={inputClass} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
            <FieldError message={errors.name_en} />
          </div>
          <div>
            <label className={labelClass} htmlFor="attr-name-bn">নাম (বাংলা)</label>
            <input id="attr-name-bn" className={`${inputClass} font-bengali`} value={nameBn} onChange={(e) => setNameBn(e.target.value)} />
            <FieldError message={errors.name_bn} />
          </div>
          <div>
            <label className={labelClass} htmlFor="attr-code">Code</label>
            <input id="attr-code" className={`${inputClass} font-mono`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="color" />
            <FieldError message={errors.code} />
          </div>
          <div>
            <label className={labelClass} htmlFor="attr-type">{bn ? "প্রদর্শন" : "Display"}</label>
            <select id="attr-type" className={inputClass} value={displayType} onChange={(e) => setDisplayType(e.target.value)}>
              {ATTRIBUTE_DISPLAY_TYPES.map((t) => (
                <option key={t} value={t}>{t === "swatch" ? "Colour swatch" : "Text"}</option>
              ))}
            </select>
            <FieldError message={errors.display_type} />
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{bn ? "বাতিল" : "Cancel"}</button>
          <button type="submit" disabled={busy} className={primaryButton}>{busy ? "..." : bn ? "সংরক্ষণ" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}

function ValueDialog({ attribute, value, onClose, onSaved }: { attribute: AdminAttribute; value: Value | null; onClose: () => void; onSaved: (message: string) => void }) {
  const toast = useToast();
  const { language } = useLocale();
  const bn = language === "bn";
  const [valueEn, setValueEn] = useState(value?.value_en ?? "");
  const [valueBn, setValueBn] = useState(value?.value_bn ?? "");
  const [swatch, setSwatch] = useState(value?.swatch_hex ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const isSwatch = attribute.display_type === "swatch";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!valueEn.trim()) found.value_en = "Enter the English value.";
    if (!valueBn.trim()) found.value_bn = "Enter the Bangla value.";
    if (swatch && !SWATCH_HEX.test(swatch)) found.swatch_hex = "Use a colour like #1A2B3C.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = { value_en: valueEn.trim(), value_bn: valueBn.trim(), swatch_hex: isSwatch && swatch ? swatch : null };
      if (value) await adminTaxonomy.updateValue(attribute.id, value.id, payload);
      else await adminTaxonomy.addValue(attribute.id, { ...payload, sort_order: attribute.values.length });
      onSaved(value ? (bn ? "মান হালনাগাদ হয়েছে" : "Value updated") : bn ? "মান যোগ হয়েছে" : "Value added");
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`${attribute.name_en}: ${value ? (bn ? "মান সম্পাদনা" : "edit value") : bn ? "নতুন মান" : "new value"}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="val-en">Value (English)</label>
            <input id="val-en" className={inputClass} value={valueEn} onChange={(e) => setValueEn(e.target.value)} />
            <FieldError message={errors.value_en} />
          </div>
          <div>
            <label className={labelClass} htmlFor="val-bn">মান (বাংলা)</label>
            <input id="val-bn" className={`${inputClass} font-bengali`} value={valueBn} onChange={(e) => setValueBn(e.target.value)} />
            <FieldError message={errors.value_bn} />
          </div>
        </div>
        {isSwatch && (
          <div>
            <label className={labelClass} htmlFor="val-hex">{bn ? "রঙ" : "Colour"}</label>
            <div className="flex items-center gap-2">
              <input type="color" aria-label="Pick a colour" value={SWATCH_HEX.test(swatch) ? swatch : "#000000"} onChange={(e) => setSwatch(e.target.value.toUpperCase())} className="w-10 h-9 rounded border border-slate-200 dark:border-slate-700 bg-transparent" />
              <input id="val-hex" className={`${inputClass} font-mono`} value={swatch} onChange={(e) => setSwatch(e.target.value)} placeholder="#1A2B3C" />
            </div>
            <FieldError message={errors.swatch_hex} />
          </div>
        )}
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{bn ? "বাতিল" : "Cancel"}</button>
          <button type="submit" disabled={busy} className={primaryButton}>{busy ? "..." : bn ? "সংরক্ষণ" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
