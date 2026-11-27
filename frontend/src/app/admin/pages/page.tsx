"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ExternalLink, FileText, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { ApiError, adminPages, emptyPageForm, firstFieldErrors, pageFormToPayload, pageToForm, type AdminPage, type PageForm } from "@/lib/api";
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

const formatWhen = (iso: string): string =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso));

export default function AdminPagesPage() {
  const { can } = useStaff();
  const toast = useToast();
  const allowed = can("cms.manage");

  const [published, setPublished] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput);
  const [dialog, setDialog] = useState<{ page: AdminPage | null } | null>(null);
  const [deleting, setDeleting] = useState<AdminPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList((page) => adminPages.list({ q: search, isPublished: published, page }), JSON.stringify([search, published]), allowed);

  if (!allowed) return <NoPermission what="manage pages" />;

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await adminPages.remove(deleting.id);
      flash(`Page "${deleting.slug}" deleted.`);
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const togglePublished = async (page: AdminPage) => {
    try {
      const updated = await adminPages.update(page.id, { is_published: !page.is_published });
      list.setItems((rows) => rows.map((r) => (r.id === updated.id ? updated : r)));
      flash(`"${updated.slug}" is now ${updated.is_published ? "published" : "a draft"}.`);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeading
        eyebrow="Content"
        title="Static Pages"
        subtitle="About, policies, FAQ and any other page the footer links to. Text is cleaned by the server before it is shown."
        action={
          <button onClick={() => setDialog({ page: null })} className={primaryButton} data-testid="page-create">
            <Plus className="w-4 h-4" />
            <span>Add Page</span>
          </button>
        }
      />
      <FlashBar message={flashMessage} />

      <div className={`${cardClass} p-4 flex flex-col lg:flex-row lg:items-center gap-3`}>
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" placeholder="Search slug or title..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search pages" className={`${filterInputClass} w-full pl-9`} />
        </div>
        <select value={published} onChange={(e) => setPublished(e.target.value)} aria-label="Published" className={filterInputClass}>
          <option value="">Published and drafts</option>
          <option value="1">Published</option>
          <option value="0">Drafts</option>
        </select>
        {list.meta && <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{list.meta.total} page{list.meta.total === 1 ? "" : "s"}</span>}
      </div>

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300" data-testid="page-table">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Page</th>
                  <th className="py-3.5 px-4">Address</th>
                  <th className="py-3.5 px-4">Updated</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/80 ${list.loading ? "opacity-60" : ""}`}>
                {list.items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition" data-testid={`page-row-${p.slug}`}>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{p.title_en}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{p.title_bn}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">/{p.slug}</td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(p.updated_at)}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border ${p.is_published ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30" : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"}`}>
                        {p.is_published ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {p.is_published && (
                          <Link href={`/pages/${p.slug}`} target="_blank" className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`View ${p.slug}`}>
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        )}
                        <button onClick={() => void togglePublished(p)} className={smallButton}>{p.is_published ? "Unpublish" : "Publish"}</button>
                        <button onClick={() => setDialog({ page: p })} className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Edit ${p.slug}`}><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => setDeleting(p)} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Delete ${p.slug}`}><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!list.loading && list.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                      {search || published ? "No page matches these filters." : "No pages yet."}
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
        <PageDialog
          page={dialog.page}
          onClose={() => setDialog(null)}
          onSaved={(saved, created) => {
            setDialog(null);
            flash(created ? `Page "${saved.slug}" created.` : `Page "${saved.slug}" saved.`);
            list.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog title={`Delete /${deleting.slug}?`} confirmLabel="Delete page" busy={busy} onConfirm={() => void remove()} onClose={() => setDeleting(null)}>
          <p>Links to this page will show "page not found". To take it offline for a while, unpublish it instead.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function PageDialog({ page, onClose, onSaved }: { page: AdminPage | null; onClose: () => void; onSaved: (saved: AdminPage, created: boolean) => void }) {
  const toast = useToast();
  const [form, setForm] = useState<PageForm>(() => (page ? pageToForm(page) : emptyPageForm()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof PageForm>(key: K, value: PageForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = pageFormToPayload(form, page !== null);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setSaving(true);
    try {
      const saved = page ? await adminPages.update(page.id, result.payload) : await adminPages.create(result.payload);
      onSaved(saved, !page);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
      setSaving(false);
    }
  };

  return (
    <Modal title={page ? `Edit /${page.slug}` : "Add page"} subtitle="The text is HTML: headings, paragraphs, lists, tables, links and images. Scripts and unsafe markup are removed on save." onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate data-testid="page-form">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass} htmlFor="pg-slug">Address (slug) *</label>
            <input id="pg-slug" value={form.slug} onChange={(e) => set("slug", e.target.value)} disabled={page !== null} placeholder="shipping-info" className={`${inputClass} font-mono`} />
            <p className="text-[11px] text-slate-400 mt-1">{page ? "Fixed once created: links point at it." : "Letters, digits, - and _ only."}</p>
            <FieldError message={errors.slug} />
          </div>
          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="pg-title-en">Title (English) *</label>
              <input id="pg-title-en" value={form.titleEn} onChange={(e) => set("titleEn", e.target.value)} className={inputClass} />
              <FieldError message={errors.title_en} />
            </div>
            <div>
              <label className={labelClass} htmlFor="pg-title-bn">Title (বাংলা) *</label>
              <input id="pg-title-bn" value={form.titleBn} onChange={(e) => set("titleBn", e.target.value)} className={inputClass} />
              <FieldError message={errors.title_bn} />
            </div>
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="pg-body-en">Text (English, HTML) *</label>
          <textarea id="pg-body-en" rows={8} value={form.bodyEn} onChange={(e) => set("bodyEn", e.target.value)} className={`${inputClass} font-mono`} />
          <FieldError message={errors.body_en} />
        </div>
        <div>
          <label className={labelClass} htmlFor="pg-body-bn">Text (বাংলা, HTML) *</label>
          <textarea id="pg-body-bn" rows={8} value={form.bodyBn} onChange={(e) => set("bodyBn", e.target.value)} className={`${inputClass} font-mono`} />
          <FieldError message={errors.body_bn} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="pg-meta-title">Search title</label>
            <input id="pg-meta-title" value={form.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} className={inputClass} />
            <FieldError message={errors.meta_title} />
          </div>
          <div>
            <label className={labelClass} htmlFor="pg-meta-desc">Search description</label>
            <input id="pg-meta-desc" value={form.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} className={inputClass} />
            <FieldError message={errors.meta_description} />
          </div>
        </div>

        <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={form.isPublished} onChange={(e) => set("isPublished", e.target.checked)} className="accent-emerald-600 w-4 h-4" />
          Published (visible on the storefront)
        </label>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton} data-testid="page-save">
            {saving ? "Saving..." : page ? "Save page" : "Create page"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
