"use client";

/** Add or edit a saved address. The area picker is the checkout's Division -> District -> Upazila cascade (AddressCascader). */

import React, { useState } from "react";
import { ADDRESS_LABELS, ApiError, addressFailureText, addressFormToPayload, addressesApi, classifyAddressError, emptyAddressForm, savedToForm, type AddressForm, type SavedAddress } from "@/lib/api";
import { AddressCascader } from "@/components/checkout/AddressCascader";
import { FieldError, Modal, ghostButton, inputClass, primaryButton } from "@/components/admin/ui";
import { useLocale } from "@/context/LocaleContext";
import type { Address } from "@/types";

export function AddressFormDialog({
  existing,
  defaults,
  onSaved,
  onClose,
  onLimit,
}: {
  existing?: SavedAddress;
  defaults?: { name?: string; phone?: string };
  onSaved: (address: SavedAddress) => void;
  onClose: () => void;
  /** Called on ADDRESS_LIMIT_REACHED so the page can reload its list. */
  onLimit?: () => void;
}) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [form, setForm] = useState<AddressForm>(existing ? savedToForm(existing) : emptyAddressForm(defaults));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof AddressForm>(key: K, value: AddressForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  // The cascader speaks in `Address` (the checkout's shape); only the ids and the street text matter here.
  const cascaderAddress: Address = {
    fullName: form.recipientName,
    phone: form.phone,
    divisionId: form.divisionId ?? undefined,
    districtId: form.districtId ?? undefined,
    upazilaId: form.upazilaId ?? undefined,
    division: "",
    district: "",
    upazila: "",
    streetAddress: form.addressLine,
    deliveryZone: "inside_dhaka",
  };
  const initial = existing && existing.serviceable ? { divisionId: existing.division.id, districtId: existing.district.id, upazilaId: existing.upazila.id } : undefined;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = addressFormToPayload(form, language);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setFormError(null);
    setBusy(true);
    try {
      const saved = existing ? await addressesApi.update(existing.id, result.payload) : await addressesApi.create(result.payload);
      onSaved(saved);
    } catch (err) {
      const kind = classifyAddressError(err);
      const known = addressFailureText(kind, language);
      if (known) {
        setFormError(known);
        if (kind === "limit_reached") onLimit?.();
      } else if (err instanceof ApiError && kind === "validation") {
        const fields: Record<string, string> = {};
        for (const f of ["label", "recipient_name", "phone", "upazila_id", "district_id", "division_id", "address_line", "landmark"]) {
          const msg = err.fieldError(f);
          if (msg) fields[f === "district_id" || f === "division_id" ? "upazila_id" : f] = msg;
        }
        setErrors(fields);
        if (Object.keys(fields).length === 0) setFormError(err.message);
      } else {
        setFormError(err instanceof ApiError ? err.message : bn ? "সংরক্ষণ করা যায়নি।" : "Could not save the address.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={existing ? (bn ? "ঠিকানা সম্পাদনা" : "Edit address") : bn ? "নতুন ঠিকানা" : "New address"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4 text-xs" data-testid="address-form">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="addr-label">
              {bn ? "ধরন" : "Label"}
            </label>
            <select id="addr-label" value={form.label} onChange={(e) => set("label", e.target.value as AddressForm["label"])} className={inputClass}>
              {ADDRESS_LABELS.map((l) => (
                <option key={l.code} value={l.code}>
                  {bn ? l.bn : l.en}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="addr-name">
              {bn ? "প্রাপকের নাম" : "Recipient name"} *
            </label>
            <input id="addr-name" value={form.recipientName} onChange={(e) => set("recipientName", e.target.value)} autoComplete="name" className={inputClass} />
            <FieldError message={errors.recipient_name} />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="addr-phone">
              {bn ? "মোবাইল নম্বর" : "Mobile number"} *
            </label>
            <input id="addr-phone" type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="01XXXXXXXXX" autoComplete="tel" className={`${inputClass} font-mono`} />
            <FieldError message={errors.phone} />
          </div>
        </div>

        <AddressCascader
          key={existing?.id ?? "new"}
          hideHeading
          initial={initial}
          address={cascaderAddress}
          addressError={errors.address_line}
          onChange={(a) => setForm((f) => ({ ...f, divisionId: a.divisionId ?? null, districtId: a.districtId ?? null, upazilaId: a.upazilaId ?? null, addressLine: a.streetAddress }))}
        />
        <FieldError message={errors.upazila_id} />
        {existing && !existing.serviceable && (
          <p className="text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-2.5">
            {bn ? "এই ঠিকানার এলাকায় এখন ডেলিভারি বন্ধ। সংরক্ষণ করতে অন্য এলাকা বেছে নিন।" : "We no longer deliver to this address's area. Choose another area to save it."}
          </p>
        )}

        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="addr-landmark">
            {bn ? "ল্যান্ডমার্ক (ঐচ্ছিক)" : "Landmark (optional)"}
          </label>
          <input id="addr-landmark" value={form.landmark} onChange={(e) => set("landmark", e.target.value)} maxLength={150} placeholder={bn ? "যেমন: মসজিদের পাশে" : "e.g. Near the mosque"} className={inputClass} />
          <FieldError message={errors.landmark} />
        </div>

        <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={form.isDefault} disabled={existing?.is_default} onChange={(e) => set("isDefault", e.target.checked)} className="accent-emerald-600" />
          {bn ? "ডিফল্ট ঠিকানা হিসেবে রাখুন" : "Make this my default address"}
        </label>

        {formError && (
          <p className="text-rose-600 dark:text-rose-400 font-semibold" role="alert" data-testid="address-form-error">
            {formError}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>
            {bn ? "বাতিল" : "Cancel"}
          </button>
          <button type="submit" disabled={busy} className={primaryButton} data-testid="address-save">
            {busy ? (bn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : bn ? "সংরক্ষণ" : "Save address"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
