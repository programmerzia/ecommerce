"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, LayoutGrid, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  MAX_GRID_CATEGORIES,
  MAX_MANUAL_PRODUCTS,
  MAX_SECTION_LIMIT,
  SCHEDULE_STATES,
  SCHEDULE_STATE_STYLE,
  SECTION_TYPES,
  adminCatalog,
  adminHomeSections,
  categoryOptionLabel,
  emptySectionForm,
  firstFieldErrors,
  moveItem,
  sectionFormToPayload,
  sectionToForm,
  sectionTypeLabel,
  type AdminCategory,
  type AdminHomeSection,
  type AdminProduct,
  type HomeSectionType,
  type SectionForm,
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
  useFlash,
  usePagedList,
  SortHeader,
} from "@/components/admin/ui";

const formatWhen = (iso: string | null): string =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "Open";

function configSummary(s: AdminHomeSection): string {
  const c = s.config;
  switch (s.type) {
    case "manual_products":
      return `${c.product_ids?.length ?? 0} product(s)`;
    case "category_grid":
      return `${c.category_ids?.length ?? 0} categor${(c.category_ids?.length ?? 0) === 1 ? "y" : "ies"}`;
    case "category_products":
      return `Category #${c.category_id ?? "?"}${c.limit ? `, up to ${c.limit}` : ""}`;
    default:
      return `Up to ${c.limit ?? 8}`;
  }
}

export default function AdminHomeSectionsPage() {
  const { can } = useStaff();
  const toast = useToast();
  const allowed = can("cms.manage");

  const [type, setType] = useState("");
  const [state, setState] = useState("");
  const [dialog, setDialog] = useState<{ section: AdminHomeSection | null } | null>(null);
  const [deleting, setDeleting] = useState<AdminHomeSection | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList((page, signal, { sort }) => adminHomeSections.list({ type, state, sort, page }), JSON.stringify([type, state]), allowed);
  // Moving a section swaps display numbers with its neighbour, which only makes sense while the list is in display order.
  const inDisplayOrder = list.sort === "" || list.sort === "sort_order";

  if (!allowed) return <NoPermission what="manage home sections" />;

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await adminHomeSections.remove(deleting.id);
      flash(`Section "${deleting.title_en}" deleted.`);
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (section: AdminHomeSection) => {
    try {
      const updated = await adminHomeSections.update(section.id, { is_active: !section.is_active });
      list.setItems((rows) => rows.map((r) => (r.id === updated.id ? updated : r)));
      flash(`"${updated.title_en}" is now ${updated.is_active ? "switched on" : "switched off"}.`);
    } catch (e) {
      toast.error(e);
    }
  };

  // Moving a section one place swaps the display order of two neighbours; both writes finish before the list reloads.
  const move = async (index: number, direction: -1 | 1) => {
    const next = moveItem(list.items, index, direction);
    if (next === list.items) return;
    const a = list.items[index];
    const b = list.items[index + direction];
    try {
      // equal numbers would not swap: give the pair distinct numbers around the neighbour's position
      const [orderA, orderB] = a.sort_order === b.sort_order ? [b.sort_order + direction, b.sort_order] : [b.sort_order, a.sort_order];
      await Promise.all([adminHomeSections.update(a.id, { sort_order: orderA }), adminHomeSections.update(b.id, { sort_order: orderB })]);
      list.reload();
    } catch (e) {
      toast.error(e);
      list.reload();
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeading
        eyebrow={{ en: "Content", bn: "কনটেন্ট" }}
        title={{ en: "Home Page Sections", bn: "হোম পেজ সেকশন" }}
        subtitle={{ en: "Product shelves and category tiles shown under the banners, in display order, with an optional schedule.", bn: "ব্যানারের নিচে দেখানো প্রোডাক্ট শেলফ ও ক্যাটাগরি টাইল, ক্রম অনুযায়ী, ঐচ্ছিক সময়সূচিসহ।" }}
        action={
          <button onClick={() => setDialog({ section: null })} className={primaryButton} data-testid="section-create">
            <Plus className="w-4 h-4" />
            <span>Add Section</span>
          </button>
        }
      />
      <FlashBar message={flashMessage} />

      <div className={`${cardClass} p-4 flex flex-col lg:flex-row lg:items-center gap-3`}>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type" className={filterInputClass}>
          <option value="">All types</option>
          {SECTION_TYPES.map((t) => (
            <option key={t.type} value={t.type}>{t.label}</option>
          ))}
        </select>
        <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State" className={filterInputClass}>
          <option value="">All states</option>
          {SCHEDULE_STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {list.meta && <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{list.meta.total} section{list.meta.total === 1 ? "" : "s"}</span>}
      </div>

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300" data-testid="section-table">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4"><SortHeader label="Order" sortKey="sort_order" sort={list.sort} onSort={list.setSort} /></th>
                  <th className="py-3.5 px-4">Section</th>
                  <th className="py-3.5 px-4"><SortHeader label="Type" sortKey="type" sort={list.sort} onSort={list.setSort} /></th>
                  <th className="py-3.5 px-4">Schedule</th>
                  <th className="py-3.5 px-4">State</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/80 ${list.loading ? "opacity-60" : ""}`}>
                {list.items.map((s, i) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition" data-testid={`section-row-${s.id}`}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <span className="font-mono w-7">{s.sort_order}</span>
                        <button onClick={() => void move(i, -1)} disabled={i === 0 || !inDisplayOrder} className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30" aria-label="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
                        <button onClick={() => void move(i, 1)} disabled={i === list.items.length - 1 || !inDisplayOrder} className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30" aria-label="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{s.title_en}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{s.title_bn}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p>{sectionTypeLabel(s.type)}</p>
                      <p className="text-[11px] text-slate-400">{configSummary(s)}</p>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 dark:text-slate-400">
                      <div>From {formatWhen(s.starts_at)}</div>
                      <div>To {formatWhen(s.ends_at)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border capitalize ${SCHEDULE_STATE_STYLE[s.state]}`}>{s.state}</span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => void toggle(s)} className={smallButton}>{s.is_active ? "Switch off" : "Switch on"}</button>
                        <button onClick={() => setDialog({ section: s })} className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Edit ${s.title_en}`}><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => setDeleting(s)} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Delete ${s.title_en}`}><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!list.loading && list.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      <LayoutGrid className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                      {type || state ? "No section matches these filters." : "No sections yet. The home page falls back to its default shelves."}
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
        <SectionDialog
          section={dialog.section}
          onClose={() => setDialog(null)}
          onSaved={(saved, created) => {
            setDialog(null);
            flash(created ? `Section "${saved.title_en}" created.` : `Section "${saved.title_en}" saved.`);
            list.reload();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog title={`Delete "${deleting.title_en}"?`} confirmLabel="Delete section" busy={busy} onConfirm={() => void remove()} onClose={() => setDeleting(null)}>
          <p>The section disappears from the home page. Products and categories are not touched.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function SectionDialog({ section, onClose, onSaved }: { section: AdminHomeSection | null; onClose: () => void; onSaved: (saved: AdminHomeSection, created: boolean) => void }) {
  const toast = useToast();
  const [form, setForm] = useState<SectionForm>(() => (section ? sectionToForm(section) : emptySectionForm()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof SectionForm>(key: K, value: SectionForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [productNames, setProductNames] = useState<Record<number, string>>({});
  const [productSearch, setProductSearch] = useState("");
  const [productResults, setProductResults] = useState<AdminProduct[]>([]);
  const searchSeq = useRef(0);

  const needsCategories = form.type === "category_products" || form.type === "category_grid";
  useEffect(() => {
    if (needsCategories && categories.length === 0) adminCatalog.categories().then(setCategories).catch((e) => toast.error(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsCategories]);

  // names of the products already in an existing section, for the chips
  useEffect(() => {
    const ids = section?.config.product_ids ?? [];
    if (!ids.length) return;
    Promise.allSettled(ids.map((id) => adminCatalog.product(id))).then((results) => {
      const names: Record<number, string> = {};
      results.forEach((r, i) => {
        names[ids[i]] = r.status === "fulfilled" ? r.value.name_en : `Product #${ids[i]}`;
      });
      setProductNames((prev) => ({ ...names, ...prev }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = productSearch.trim();
    if (form.type !== "manual_products" || q.length < 2) return setProductResults([]);
    const seq = ++searchSeq.current;
    const t = setTimeout(() => {
      adminCatalog
        .products({ q, perPage: 8 })
        .then((r) => seq === searchSeq.current && setProductResults(r.items))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [productSearch, form.type]);

  const addProduct = (p: AdminProduct) => {
    if (form.productIds.includes(p.id) || form.productIds.length >= MAX_MANUAL_PRODUCTS) return;
    setProductNames((n) => ({ ...n, [p.id]: p.name_en }));
    set("productIds", [...form.productIds, p.id]);
    setProductSearch("");
  };

  const toggleCategory = (id: number) =>
    set("categoryIds", form.categoryIds.includes(id) ? form.categoryIds.filter((c) => c !== id) : form.categoryIds.length < MAX_GRID_CATEGORIES ? [...form.categoryIds, id] : form.categoryIds);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = sectionFormToPayload(form);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setSaving(true);
    try {
      const saved = section ? await adminHomeSections.update(section.id, result.payload) : await adminHomeSections.create(result.payload);
      onSaved(saved, !section);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
      setSaving(false);
    }
  };

  const typeInfo = SECTION_TYPES.find((t) => t.type === form.type);

  return (
    <Modal title={section ? "Edit section" : "Add section"} subtitle={typeInfo?.hint} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate data-testid="section-form">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="hs-type">Type *</label>
            <select id="hs-type" value={form.type} onChange={(e) => set("type", e.target.value as HomeSectionType)} className={inputClass}>
              {SECTION_TYPES.map((t) => (
                <option key={t.type} value={t.type}>{t.label}</option>
              ))}
            </select>
            <FieldError message={errors.type} />
          </div>
          <div>
            <label className={labelClass} htmlFor="hs-sort">Display order</label>
            <input id="hs-sort" inputMode="numeric" value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} className={`${inputClass} font-mono`} />
            <FieldError message={errors.sort_order} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="hs-title-en">Title (English) *</label>
            <input id="hs-title-en" value={form.titleEn} onChange={(e) => set("titleEn", e.target.value)} className={inputClass} />
            <FieldError message={errors.title_en} />
          </div>
          <div>
            <label className={labelClass} htmlFor="hs-title-bn">Title (বাংলা) *</label>
            <input id="hs-title-bn" value={form.titleBn} onChange={(e) => set("titleBn", e.target.value)} className={inputClass} />
            <FieldError message={errors.title_bn} />
          </div>
        </div>

        {(form.type === "featured" || form.type === "new_arrivals" || form.type === "best_selling" || form.type === "category_products") && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {form.type === "category_products" && (
              <div>
                <label className={labelClass} htmlFor="hs-category">Category *</label>
                <select id="hs-category" value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={inputClass}>
                  <option value="">Choose...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{categoryOptionLabel(c)}</option>
                  ))}
                </select>
                <FieldError message={errors["config.category_id"]} />
              </div>
            )}
            <div>
              <label className={labelClass} htmlFor="hs-limit">How many products (1-{MAX_SECTION_LIMIT})</label>
              <input id="hs-limit" inputMode="numeric" value={form.limit} onChange={(e) => set("limit", e.target.value)} placeholder="8" className={`${inputClass} font-mono`} />
              <FieldError message={errors["config.limit"]} />
            </div>
          </div>
        )}

        {form.type === "manual_products" && (
          <div className="space-y-2">
            <label className={labelClass} htmlFor="hs-product-search">Products ({form.productIds.length}/{MAX_MANUAL_PRODUCTS}), shown in this order *</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input id="hs-product-search" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search products by name or SKU..." className={`${inputClass} pl-9`} />
            </div>
            {productResults.length > 0 && (
              <ul className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
                {productResults.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => addProduct(p)} disabled={form.productIds.includes(p.id)} className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40">
                      {p.name_en}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <ol className="space-y-1">
              {form.productIds.map((id, i) => (
                <li key={id} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5">
                  <span className="font-mono text-slate-400 w-5">{i + 1}</span>
                  <span className="flex-1 truncate">{productNames[id] ?? `Product #${id}`}</span>
                  <button type="button" onClick={() => set("productIds", moveItem(form.productIds, i, -1))} disabled={i === 0} aria-label="Move up" className="p-0.5 text-slate-400 disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => set("productIds", moveItem(form.productIds, i, 1))} disabled={i === form.productIds.length - 1} aria-label="Move down" className="p-0.5 text-slate-400 disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => set("productIds", form.productIds.filter((p) => p !== id))} aria-label="Remove" className="p-0.5 text-slate-400 hover:text-red-600"><X className="w-3.5 h-3.5" /></button>
                </li>
              ))}
            </ol>
            <FieldError message={errors["config.product_ids"]} />
          </div>
        )}

        {form.type === "category_grid" && (
          <div className="space-y-2">
            <span className={labelClass}>Categories ({form.categoryIds.length}/{MAX_GRID_CATEGORIES}), tiles follow the order you pick *</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl p-2">
              {categories.map((c) => {
                const position = form.categoryIds.indexOf(c.id);
                return (
                  <label key={c.id} className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    <input type="checkbox" checked={position >= 0} onChange={() => toggleCategory(c.id)} className="accent-emerald-600" />
                    <span className="flex-1">{categoryOptionLabel(c)}</span>
                    {position >= 0 && <span className="font-mono text-[10px] text-emerald-600">#{position + 1}</span>}
                  </label>
                );
              })}
            </div>
            <FieldError message={errors["config.category_ids"]} />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="hs-start">Starts (your time zone)</label>
            <input id="hs-start" type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={inputClass} />
            <FieldError message={errors.starts_at} />
          </div>
          <div>
            <label className={labelClass} htmlFor="hs-end">Ends</label>
            <input id="hs-end" type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} className={inputClass} />
            <FieldError message={errors.ends_at} />
          </div>
        </div>

        <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} className="accent-emerald-600 w-4 h-4" />
          Active
        </label>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButton} data-testid="section-save">
            {saving ? "Saving..." : section ? "Save section" : "Create section"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
