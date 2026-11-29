"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  BANNER_PLACEMENTS,
  SCHEDULE_STATES,
  adminBanners,
  bannerFormToPayload,
  bannerToForm,
  emptyBannerForm,
  firstFieldErrors,
  type AdminBanner,
  type BannerForm,
  type BannerPlacement,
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
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ImageUploadField } from "@/components/admin/ImageUploadField";

const PLACEMENT_HELP: Record<BannerPlacement, string> = {
  hero: "The large slider at the top of the home page. Several live banners rotate.",
  promo: "The two cards beside the hero.",
  strip: "The four small service tiles under the hero.",
};

const formatWhen = (iso: string | null): string =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "Open";

export default function AdminBannersPage() {
  const { can } = useStaff();
  const toast = useToast();
  const allowed = can("cms.manage");

  const [dialog, setDialog] = useState<{ banner: AdminBanner | null } | null>(null);
  const [deleting, setDeleting] = useState<AdminBanner | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList((page, signal, { sort, filters }) => adminBanners.list({ q: filters.q, placement: filters.placement ?? "", state: filters.state ?? "", sort, page }), "", allowed);
  const search = list.filters.q ?? "";
  const placement = list.filters.placement ?? "";
  const state = list.filters.state ?? "";

  if (!allowed) return <NoPermission what="manage banners" />;

  const remove = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await adminBanners.remove(deleting.id);
      flash(`Banner "${deleting.title_en}" deleted.`);
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setDeleteBusy(false);
    }
  };

  const toggle = async (banner: AdminBanner) => {
    try {
      const updated = await adminBanners.update(banner.id, { is_active: !banner.is_active });
      list.setItems((rows) => rows.map((r) => (r.id === updated.id ? updated : r)));
      flash(`"${updated.title_en}" is now ${updated.is_active ? "switched on" : "switched off"}.`);
    } catch (e) {
      toast.error(e);
    }
  };

  const columns: Column<AdminBanner>[] = [
    {
      key: "banner",
      header: { en: "Banner", bn: "ব্যানার" },
      sortKey: "title_en",
      cell: (b) => (
        <div className="flex items-center gap-3 min-w-[14rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={b.image_desktop_url} alt="" className="w-20 h-12 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0" />
          <div className="min-w-0">
            <p className="font-bold text-slate-900 dark:text-white truncate">{b.title_en}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{b.title_bn}</p>
            {b.link_url && <p className="text-[10px] font-mono text-slate-400 truncate">{b.link_url}</p>}
          </div>
        </div>
      ),
    },
    { key: "placement", header: { en: "Placement", bn: "অবস্থান" }, sortKey: "placement", cell: (b) => <span className="capitalize">{b.placement}</span> },
    { key: "order", header: { en: "Order", bn: "ক্রম" }, sortKey: "sort_order", cell: (b) => <span className="font-mono">{b.sort_order}</span> },
    {
      key: "schedule",
      header: { en: "Schedule", bn: "সময়সূচি" },
      sortKey: "starts_at",
      cell: (b) => (
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          <div>From {formatWhen(b.starts_at)}</div>
          <div>To {formatWhen(b.ends_at)}</div>
        </div>
      ),
    },
    {
      key: "state",
      header: { en: "State", bn: "অবস্থা" },
      cell: (b) => (
        <span data-testid={`banner-state-${b.id}`}>
          <StatusBadge status={b.state === "live" ? "active" : b.state} label={b.state[0].toUpperCase() + b.state.slice(1)} />
        </span>
      ),
    },
    {
      key: "actions",
      header: { en: "Actions", bn: "অ্যাকশন" },
      align: "right",
      cell: (b) => (
        <div className="inline-flex items-center gap-1 whitespace-nowrap">
          <button onClick={() => void toggle(b)} className={smallButton}>{b.is_active ? "Switch off" : "Switch on"}</button>
          <button onClick={() => setDialog({ banner: b })} className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Edit ${b.title_en}`}><Pencil className="w-4 h-4" /></button>
          <button onClick={() => setDeleting(b)} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Delete ${b.title_en}`}><Trash2 className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeading
        eyebrow={{ en: "Content", bn: "কনটেন্ট" }}
        title={{ en: "Home Banners", bn: "হোম ব্যানার" }}
        subtitle={{ en: "Hero, promo and strip banners with an optional schedule. Only live banners reach the storefront, within a minute.", bn: "হিরো, প্রোমো ও স্ট্রিপ ব্যানার, ঐচ্ছিক সময়সূচিসহ। শুধু লাইভ ব্যানার এক মিনিটের মধ্যে স্টোরফ্রন্টে যায়।" }}
        action={
          <button onClick={() => setDialog({ banner: null })} className={primaryButton} data-testid="banner-create">
            <Plus className="w-4 h-4" />
            <span>Add Banner</span>
          </button>
        }
      />
      <FlashBar message={flashMessage} />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: "Search title..." }}
        selects={[
          { key: "placement", label: "Placement", allLabel: "All placements", options: BANNER_PLACEMENTS.map((p) => ({ value: p, label: p })) },
          { key: "state", label: "State", allLabel: "All states", options: SCHEDULE_STATES.map((st) => ({ value: st, label: st })) },
        ]}
        extra={list.meta ? <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{list.meta.total} banner{list.meta.total === 1 ? "" : "s"}</span> : undefined}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div data-testid="banner-table">
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(b) => b.id}
            loading={list.loading}
            sort={list.sort}
            onSortChange={list.setSort}
            meta={list.meta}
            onPage={list.setPage}
            rowProps={(b) => ({ "data-testid": `banner-row-${b.id}` })}
            caption="Banners"
            emptyTitle={search || placement || state ? "No banner matches these filters." : "No banners yet."}
            emptyBody={search || placement || state ? undefined : "The home page shows its built-in hero until you add one."}
          />
        </div>
      )}

      {dialog && (
        <BannerDialog
          banner={dialog.banner}
          onClose={() => setDialog(null)}
          onSaved={(saved, created) => {
            setDialog(null);
            flash(created ? `Banner "${saved.title_en}" created.` : `Banner "${saved.title_en}" saved.`);
            list.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog title={`Delete "${deleting.title_en}"?`} confirmLabel="Delete banner" busy={deleteBusy} onConfirm={() => void remove()} onClose={() => setDeleting(null)}>
          <p>The banner and its image files are removed for good. To hide it for a while, switch it off instead.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function BannerDialog({ banner, onClose, onSaved }: { banner: AdminBanner | null; onClose: () => void; onSaved: (saved: AdminBanner, created: boolean) => void }) {
  const toast = useToast();
  const [form, setForm] = useState<BannerForm>(() => (banner ? bannerToForm(banner) : emptyBannerForm()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof BannerForm>(key: K, value: BannerForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = bannerFormToPayload(form);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setSaving(true);
    try {
      const saved = banner ? await adminBanners.update(banner.id, result.payload) : await adminBanners.create(result.payload);
      onSaved(saved, !banner);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
      setSaving(false);
    }
  };

  return (
    <Modal title={banner ? "Edit banner" : "Add banner"} subtitle={PLACEMENT_HELP[form.placement]} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate data-testid="banner-form">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass} htmlFor="bn-placement">Placement *</label>
            <select id="bn-placement" value={form.placement} onChange={(e) => set("placement", e.target.value as BannerPlacement)} className={inputClass}>
              {BANNER_PLACEMENTS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <FieldError message={errors.placement} />
          </div>
          <div>
            <label className={labelClass} htmlFor="bn-sort">Display order</label>
            <input id="bn-sort" inputMode="numeric" value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} className={`${inputClass} font-mono`} />
            <p className="text-[11px] text-slate-400 mt-1">Lower numbers show first.</p>
            <FieldError message={errors.sort_order} />
          </div>
          <label className="flex items-center gap-2 self-end pb-2 font-bold text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} className="accent-emerald-600 w-4 h-4" />
            Active
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="bn-title-en">Title (English) *</label>
            <input id="bn-title-en" value={form.titleEn} onChange={(e) => set("titleEn", e.target.value)} className={inputClass} />
            <FieldError message={errors.title_en} />
          </div>
          <div>
            <label className={labelClass} htmlFor="bn-title-bn">Title (বাংলা) *</label>
            <input id="bn-title-bn" value={form.titleBn} onChange={(e) => set("titleBn", e.target.value)} className={inputClass} />
            <FieldError message={errors.title_bn} />
          </div>
          <div>
            <label className={labelClass} htmlFor="bn-sub-en">Subtitle (English)</label>
            <input id="bn-sub-en" value={form.subtitleEn} onChange={(e) => set("subtitleEn", e.target.value)} className={inputClass} />
            <FieldError message={errors.subtitle_en} />
          </div>
          <div>
            <label className={labelClass} htmlFor="bn-sub-bn">Subtitle (বাংলা)</label>
            <input id="bn-sub-bn" value={form.subtitleBn} onChange={(e) => set("subtitleBn", e.target.value)} className={inputClass} />
            <FieldError message={errors.subtitle_bn} />
          </div>
          <div>
            <label className={labelClass} htmlFor="bn-cta-en">Button label (English)</label>
            <input id="bn-cta-en" value={form.ctaLabelEn} onChange={(e) => set("ctaLabelEn", e.target.value)} className={inputClass} />
            <FieldError message={errors.cta_label_en} />
          </div>
          <div>
            <label className={labelClass} htmlFor="bn-cta-bn">Button label (বাংলা)</label>
            <input id="bn-cta-bn" value={form.ctaLabelBn} onChange={(e) => set("ctaLabelBn", e.target.value)} className={inputClass} />
            <FieldError message={errors.cta_label_bn} />
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="bn-link">Link</label>
          <input id="bn-link" value={form.linkUrl} onChange={(e) => set("linkUrl", e.target.value)} placeholder="/products or https://..." className={`${inputClass} font-mono`} />
          <FieldError message={errors.link_url} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ImageUploadField label="Desktop image" required url={form.imageDesktopUrl} error={errors.image_desktop_path} testId="banner-image-desktop" onChange={(path, url) => setForm((f) => ({ ...f, imageDesktopPath: path, imageDesktopUrl: url }))} />
          <ImageUploadField label="Mobile image (optional)" url={form.imageMobileUrl} error={errors.image_mobile_path} testId="banner-image-mobile" onChange={(path, url) => setForm((f) => ({ ...f, imageMobilePath: path, imageMobileUrl: url }))} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="bn-start">Starts (your time zone)</label>
            <input id="bn-start" type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={inputClass} />
            <FieldError message={errors.starts_at} />
          </div>
          <div>
            <label className={labelClass} htmlFor="bn-end">Ends</label>
            <input id="bn-end" type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} className={inputClass} />
            <FieldError message={errors.ends_at} />
          </div>
        </div>
        <p className="text-[11px] text-slate-400">Leave both empty to show the banner as long as it is active.</p>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton} data-testid="banner-save">
            {saving ? "Saving..." : banner ? "Save banner" : "Create banner"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
