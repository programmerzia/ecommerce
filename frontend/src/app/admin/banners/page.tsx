"use client";

import React, { useState } from "react";
import { ImageIcon, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  BANNER_PLACEMENTS,
  SCHEDULE_STATES,
  SCHEDULE_STATE_STYLE,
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
  Pager,
  cardClass,
  filterInputClass,
  ghostButton,
  inputClass,
  labelClass,
  primaryButton,
  smallButton,
  useDebounced,
  useFlash,
  usePagedList,
} from "@/components/admin/ui";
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

  const [placement, setPlacement] = useState("");
  const [state, setState] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput);
  const [dialog, setDialog] = useState<{ banner: AdminBanner | null } | null>(null);
  const [deleting, setDeleting] = useState<AdminBanner | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList((page, signal) => adminBanners.list({ q: search, placement, state, page }), JSON.stringify([search, placement, state]), allowed);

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

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeading
        eyebrow="Content"
        title="Home Banners"
        subtitle="Hero, promo and strip banners with an optional schedule. Only live banners reach the storefront, within a minute."
        action={
          <button onClick={() => setDialog({ banner: null })} className={primaryButton} data-testid="banner-create">
            <Plus className="w-4 h-4" />
            <span>Add Banner</span>
          </button>
        }
      />
      <FlashBar message={flashMessage} />

      <div className={`${cardClass} p-4 flex flex-col lg:flex-row lg:items-center gap-3`}>
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" placeholder="Search title..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search banners" className={`${filterInputClass} w-full pl-9`} />
        </div>
        <select value={placement} onChange={(e) => setPlacement(e.target.value)} aria-label="Placement" className={filterInputClass}>
          <option value="">All placements</option>
          {BANNER_PLACEMENTS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State" className={filterInputClass}>
          <option value="">All states</option>
          {SCHEDULE_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {list.meta && <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{list.meta.total} banner{list.meta.total === 1 ? "" : "s"}</span>}
      </div>

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300" data-testid="banner-table">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Banner</th>
                  <th className="py-3.5 px-4">Placement</th>
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Schedule</th>
                  <th className="py-3.5 px-4">State</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/80 ${list.loading ? "opacity-60" : ""}`}>
                {list.items.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition" data-testid={`banner-row-${b.id}`}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={b.image_desktop_url} alt="" className="w-20 h-12 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">{b.title_en}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{b.title_bn}</p>
                          {b.link_url && <p className="text-[10px] font-mono text-slate-400 truncate">{b.link_url}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 capitalize">{b.placement}</td>
                    <td className="py-3 px-4 font-mono">{b.sort_order}</td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 dark:text-slate-400">
                      <div>From {formatWhen(b.starts_at)}</div>
                      <div>To {formatWhen(b.ends_at)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border capitalize ${SCHEDULE_STATE_STYLE[b.state]}`} data-testid={`banner-state-${b.id}`}>
                        {b.state}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => void toggle(b)} className={smallButton}>
                          {b.is_active ? "Switch off" : "Switch on"}
                        </button>
                        <button onClick={() => setDialog({ banner: b })} className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Edit ${b.title_en}`}>
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => setDeleting(b)} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Delete ${b.title_en}`}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!list.loading && list.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      <ImageIcon className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                      {search || placement || state ? "No banner matches these filters." : "No banners yet. The home page shows its built-in hero until you add one."}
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
