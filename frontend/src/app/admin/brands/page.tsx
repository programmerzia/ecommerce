"use client";

import React, { useState } from "react";
import { Award, Pencil, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { adminTaxonomy, ApiError, brandPayload, brandToForm, emptyBrandForm, firstFieldErrors, slugify, validateSlugAndNames, type AdminBrand, type BrandForm } from "@/lib/api";
import { ConfirmDialog, FieldError, FlashBar, Modal, NoPermission, PageHeading, ghostButton, inputClass, labelClass, primaryButton, smallButton, useFlash, usePagedList } from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ImageUploadField } from "@/components/admin/ImageUploadField";

export default function AdminBrandsPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const canView = can("catalog.view");
  const canManage = can("catalog.manage");

  const [dialog, setDialog] = useState<{ brand: AdminBrand | null } | null>(null);
  const [deleting, setDeleting] = useState<AdminBrand | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList((page, signal, { filters }) => adminTaxonomy.brands({ q: filters.q, page }), "", canView);

  if (!canView) return <NoPermission what="view brands" />;

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await adminTaxonomy.deleteBrand(deleting.id);
      flash(bn ? "ব্র্যান্ড মুছে ফেলা হয়েছে" : `"${deleting.name_en}" deleted`);
      setDeleting(null);
      list.reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setDeleteError(e.message);
      else toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<AdminBrand>[] = [
    {
      key: "brand",
      header: { en: "Brand", bn: "ব্র্যান্ড" },
      cell: (b) => (
        <div className="flex items-center gap-3">
          {b.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.logo_url} alt="" className="w-10 h-10 rounded-lg object-contain bg-white border border-slate-200 dark:border-slate-700" />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
              <Award className="w-4 h-4" />
            </div>
          )}
          <div>
            <p className="font-bold text-slate-900 dark:text-white">{b.name_en}</p>
            <p className="text-[11px] text-slate-500 font-bengali">{b.name_bn}</p>
          </div>
        </div>
      ),
    },
    { key: "slug", header: "Slug", cell: (b) => <span className="font-mono text-[11px]">{b.slug}</span> },
    { key: "status", header: { en: "Status", bn: "অবস্থা" }, cell: (b) => <StatusBadge status={b.is_active ? "active" : "inactive"} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (b) =>
        canManage ? (
          <div className="flex justify-end gap-1.5">
            <button type="button" onClick={() => setDialog({ brand: b })} className={`${smallButton} inline-flex items-center gap-1`} aria-label={`Edit ${b.name_en}`}>
              <Pencil className="w-3 h-3" /> {bn ? "সম্পাদনা" : "Edit"}
            </button>
            <button type="button" onClick={() => { setDeleteError(null); setDeleting(b); }} className={`${smallButton} text-red-600`} aria-label={`Delete ${b.name_en}`}>
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeading
        eyebrow={bn ? "ক্যাটালগ" : "Catalog"}
        title={bn ? "ব্র্যান্ড" : "Brands"}
        subtitle={bn ? "প্রোডাক্টের ব্র্যান্ড ও লোগো।" : "The brands products belong to, with their logos."}
        action={
          canManage && (
            <button onClick={() => setDialog({ brand: null })} className={primaryButton} data-testid="brand-create">
              <Plus className="w-4 h-4" />
              <span>{bn ? "নতুন ব্র্যান্ড" : "New brand"}</span>
            </button>
          )
        }
      />
      <FlashBar message={flashMessage} />
      <FilterBar values={list.filters} onChange={list.setFilters} search={{ placeholder: { en: "Search brands...", bn: "ব্র্যান্ড খুঁজুন..." } }} />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          columns={columns}
          rows={list.items}
          rowKey={(b) => b.id}
          loading={list.loading}
          meta={list.meta}
          onPage={list.setPage}
          caption="Brands"
          emptyTitle={{ en: "No brands found", bn: "কোনো ব্র্যান্ড পাওয়া যায়নি" }}
        />
      )}

      {dialog && (
        <BrandDialog
          brand={dialog.brand}
          onClose={() => setDialog(null)}
          onSaved={(message) => {
            setDialog(null);
            flash(message);
            list.reload();
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog title={bn ? "ব্র্যান্ড মুছবেন?" : "Delete this brand?"} confirmLabel={bn ? "মুছুন" : "Delete"} busy={busy} onConfirm={remove} onClose={() => setDeleting(null)}>
          <p>
            <strong>{deleting.name_en}</strong> {bn ? "মুছে ফেলা হবে।" : "will be deleted."}
          </p>
          {deleteError && <p className="text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2" role="alert">{deleteError}</p>}
        </ConfirmDialog>
      )}
    </div>
  );
}

function BrandDialog({ brand, onClose, onSaved }: { brand: AdminBrand | null; onClose: () => void; onSaved: (message: string) => void }) {
  const toast = useToast();
  const { language } = useLocale();
  const bn = language === "bn";
  const [form, setForm] = useState<BrandForm>(() => (brand ? brandToForm(brand) : emptyBrandForm()));
  const [logoUrl, setLogoUrl] = useState(brand?.logo_url ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(brand));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof BrandForm>(key: K, value: BrandForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateSlugAndNames(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = brandPayload(form);
      if (brand) await adminTaxonomy.updateBrand(brand.id, payload);
      else await adminTaxonomy.createBrand(payload);
      onSaved(brand ? (bn ? "ব্র্যান্ড হালনাগাদ হয়েছে" : "Brand updated") : bn ? "ব্র্যান্ড তৈরি হয়েছে" : "Brand created");
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={brand ? (bn ? "ব্র্যান্ড সম্পাদনা" : "Edit brand") : bn ? "নতুন ব্র্যান্ড" : "New brand"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="brand-name-en">Name (English)</label>
            <input id="brand-name-en" className={inputClass} value={form.nameEn} onChange={(e) => { set("nameEn", e.target.value); if (!slugTouched) set("slug", slugify(e.target.value)); }} />
            <FieldError message={errors.name_en} />
          </div>
          <div>
            <label className={labelClass} htmlFor="brand-name-bn">নাম (বাংলা)</label>
            <input id="brand-name-bn" className={`${inputClass} font-bengali`} value={form.nameBn} onChange={(e) => set("nameBn", e.target.value)} />
            <FieldError message={errors.name_bn} />
          </div>
        </div>
        <div>
          <label className={labelClass} htmlFor="brand-slug">Slug</label>
          <input id="brand-slug" className={`${inputClass} font-mono`} value={form.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} />
          <FieldError message={errors.slug} />
        </div>
        <ImageUploadField label={bn ? "লোগো" : "Logo"} url={logoUrl} purpose="brand" error={errors.logo_path} onChange={(path, url) => { setLogoUrl(url); setForm((f) => ({ ...f, logoPath: path, removeLogo: path === "" })); }} />
        <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} className="accent-emerald-600" />
          {bn ? "সক্রিয়" : "Active"}
        </label>
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{bn ? "বাতিল" : "Cancel"}</button>
          <button type="submit" disabled={busy} className={primaryButton}>{busy ? (bn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : bn ? "সংরক্ষণ" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
