"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FolderTree, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import {
  adminTaxonomy,
  buildCategoryTree,
  categoryOptionLabel,
  categoryPayload,
  categoryToForm,
  emptyCategoryForm,
  firstFieldErrors,
  reorderByDrop,
  reorderSiblings,
  serializeError,
  slugify,
  validateSlugAndNames,
  ApiError,
  type AdminCategory,
  type CategoryForm,
  type CategoryNode,
  type SerializedApiError,
} from "@/lib/api";
import { ConfirmDialog, FieldError, FlashBar, Modal, NoPermission, PageHeading, cardClass, ghostButton, inputClass, labelClass, primaryButton, useFlash } from "@/components/admin/ui";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { EmptyState } from "@/components/admin/EmptyState";

/** Every page of the category list (the API caps a page at 100). */
async function loadAll(): Promise<AdminCategory[]> {
  const first = await adminTaxonomy.categories({ page: 1, perPage: 100 });
  const all = [...first.items];
  for (let page = 2; page <= first.meta.last_page; page++) all.push(...(await adminTaxonomy.categories({ page, perPage: 100 })).items);
  return all;
}

export default function AdminCategoriesPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const canView = can("catalog.view");
  const canManage = can("catalog.manage");

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [dialog, setDialog] = useState<{ category: AdminCategory | null; parentId: string } | null>(null);
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const [flashMessage, flash] = useFlash();

  const load = useCallback(() => {
    setLoading(true);
    loadAll()
      .then((all) => {
        setCategories(all);
        setError(null);
      })
      .catch((e) => setError(serializeError(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (canView) load();
  }, [canView, load]);

  const tree = useMemo(() => buildCategoryTree(categories), [categories]);
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Open the top level on the first load so the tree is not a single closed row.
  useEffect(() => {
    if (categories.length && expanded.size === 0) setExpanded(new Set(categories.filter((c) => c.parent_id === null).map((c) => c.id)));
    // only when the data first arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.length === 0]);

  if (!canView) return <NoPermission what="view categories" />;

  const toggle = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const applyOrder = async (items: { id: number; sort_order: number }[] | null) => {
    if (!items) return;
    try {
      await adminTaxonomy.reorderCategories(items);
      setCategories((prev) => prev.map((c) => ({ ...c, sort_order: items.find((i) => i.id === c.id)?.sort_order ?? c.sort_order })));
      flash(bn ? "ক্রম সংরক্ষিত হয়েছে" : "Order saved");
    } catch (e) {
      toast.error(e);
      load();
    }
  };

  const siblingsOf = (node: CategoryNode): CategoryNode[] => (node.parent_id === null ? tree : (findNode(tree, node.parent_id)?.children ?? []));

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await adminTaxonomy.deleteCategory(deleting.id);
      flash(bn ? "ক্যাটাগরি মুছে ফেলা হয়েছে" : `"${deleting.name_en}" deleted`);
      setDeleting(null);
      load();
    } catch (e) {
      // CATEGORY_HAS_CHILDREN / CATEGORY_HAS_PRODUCTS: the API's own words, shown inside the dialog
      if (e instanceof ApiError && e.status === 409) setDeleteError(e.message);
      else toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const renderNode = (node: CategoryNode, level: number): React.ReactNode => {
    const open = expanded.has(node.id);
    const siblings = siblingsOf(node);
    const index = siblings.findIndex((s) => s.id === node.id);
    return (
      <React.Fragment key={node.id}>
        <li
          draggable={canManage}
          onDragStart={() => setDragId(node.id)}
          onDragEnd={() => setDragId(null)}
          onDragOver={(e) => {
            const dragged = dragId === null ? undefined : byId.get(dragId);
            if (dragged && dragged.parent_id === node.parent_id && dragged.id !== node.id) e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragId !== null) void applyOrder(reorderByDrop(siblings, dragId, node.id));
            setDragId(null);
          }}
          className={`flex items-center gap-2 px-3 py-2.5 border-b border-slate-100 dark:border-slate-800/80 text-xs ${dragId === node.id ? "opacity-40" : ""}`}
          style={{ paddingLeft: `${12 + level * 24}px` }}
          data-testid="category-row"
        >
          {canManage && <GripVertical className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 cursor-grab shrink-0" aria-hidden="true" />}
          <button type="button" onClick={() => toggle(node.id)} disabled={node.children.length === 0} aria-label={open ? "Collapse" : "Expand"} className="p-0.5 text-slate-400 disabled:opacity-0">
            {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          {node.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={node.image_url} alt="" className="w-8 h-8 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0" />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
              <FolderTree className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-bold text-slate-900 dark:text-white truncate">{bn ? node.name_bn : node.name_en}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {bn ? node.name_en : node.name_bn} · <span className="font-mono">{node.slug}</span>
            </p>
          </div>
          <StatusBadge status={node.is_active ? "active" : "inactive"} />
          {canManage && (
            <div className="flex items-center gap-1 shrink-0">
              <button type="button" disabled={index <= 0} onClick={() => void applyOrder(reorderSiblings(siblings, node.id, "up"))} aria-label="Move up" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30">
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button type="button" disabled={index >= siblings.length - 1} onClick={() => void applyOrder(reorderSiblings(siblings, node.id, "down"))} aria-label="Move down" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30">
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setDialog({ category: null, parentId: String(node.id) })} aria-label="Add subcategory" title={bn ? "সাব-ক্যাটাগরি যোগ" : "Add subcategory"} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setDialog({ category: node, parentId: "" })} aria-label="Edit" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => { setDeleteError(null); setDeleting(node); }} aria-label="Delete" className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </li>
        {open && node.children.map((child) => renderNode(child, level + 1))}
      </React.Fragment>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeading
        eyebrow={bn ? "ক্যাটালগ" : "Catalog"}
        title={bn ? "ক্যাটাগরি" : "Categories"}
        subtitle={bn ? "ক্যাটাগরির গাছ। ক্রম বদলাতে টেনে আনুন বা তীর চাপুন।" : "The category tree. Drag a row, or use the arrows, to change the order among its siblings."}
        action={
          canManage && (
            <button onClick={() => setDialog({ category: null, parentId: "" })} className={primaryButton} data-testid="category-create">
              <Plus className="w-4 h-4" />
              <span>{bn ? "নতুন ক্যাটাগরি" : "New category"}</span>
            </button>
          )
        }
      />
      <FlashBar message={flashMessage} />

      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : loading && categories.length === 0 ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          {tree.length === 0 ? <EmptyState title={{ en: "No categories yet", bn: "এখনও কোনো ক্যাটাগরি নেই" }} /> : <ul>{tree.map((n) => renderNode(n, 0))}</ul>}
        </div>
      )}

      {dialog && (
        <CategoryDialog
          category={dialog.category}
          initialParentId={dialog.parentId}
          categories={categories}
          onClose={() => setDialog(null)}
          onSaved={(message) => {
            setDialog(null);
            flash(message);
            load();
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog title={bn ? "ক্যাটাগরি মুছবেন?" : "Delete this category?"} confirmLabel={bn ? "মুছুন" : "Delete"} busy={busy} onConfirm={remove} onClose={() => setDeleting(null)}>
          <p>
            <strong>{deleting.name_en}</strong> {bn ? "মুছে ফেলা হবে।" : "will be removed from the store."}
          </p>
          {deleteError && (
            <p className="text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2" role="alert">
              {deleteError}
            </p>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}

function findNode(nodes: CategoryNode[], id: number): CategoryNode | undefined {
  for (const n of nodes) {
    if (n.id === id) return n;
    const inner = findNode(n.children, id);
    if (inner) return inner;
  }
  return undefined;
}

/** Ids of a category and everything under it: they cannot be its parent. */
function descendantIds(categories: AdminCategory[], id: number): Set<number> {
  const out = new Set<number>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) if (c.parent_id !== null && out.has(c.parent_id) && !out.has(c.id)) (out.add(c.id), (grew = true));
  }
  return out;
}

function CategoryDialog({
  category,
  initialParentId,
  categories,
  onClose,
  onSaved,
}: {
  category: AdminCategory | null;
  initialParentId: string;
  categories: AdminCategory[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const toast = useToast();
  const { language } = useLocale();
  const bn = language === "bn";
  const [form, setForm] = useState<CategoryForm>(() => (category ? categoryToForm(category) : emptyCategoryForm(initialParentId)));
  const [imageUrl, setImageUrl] = useState(category?.image_url ?? "");
  const [bannerUrl, setBannerUrl] = useState(category?.banner_url ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof CategoryForm>(key: K, value: CategoryForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const blocked = category ? descendantIds(categories, category.id) : new Set<number>();
  const parentOptions = categories.filter((c) => !blocked.has(c.id));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateSlugAndNames(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = categoryPayload(form);
      if (category) await adminTaxonomy.updateCategory(category.id, payload);
      else await adminTaxonomy.createCategory(payload);
      onSaved(category ? (bn ? "ক্যাটাগরি হালনাগাদ হয়েছে" : "Category updated") : bn ? "ক্যাটাগরি তৈরি হয়েছে" : "Category created");
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setErrors(firstFieldErrors(err.errors));
      else toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={category ? (bn ? "ক্যাটাগরি সম্পাদনা" : "Edit category") : bn ? "নতুন ক্যাটাগরি" : "New category"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4 text-xs" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="cat-name-en">Name (English)</label>
            <input id="cat-name-en" className={inputClass} value={form.nameEn} onChange={(e) => { set("nameEn", e.target.value); if (!slugTouched) set("slug", slugify(e.target.value)); }} />
            <FieldError message={errors.name_en} />
          </div>
          <div>
            <label className={labelClass} htmlFor="cat-name-bn">নাম (বাংলা)</label>
            <input id="cat-name-bn" className={`${inputClass} font-bengali`} value={form.nameBn} onChange={(e) => set("nameBn", e.target.value)} />
            <FieldError message={errors.name_bn} />
          </div>
          <div>
            <label className={labelClass} htmlFor="cat-slug">Slug</label>
            <input id="cat-slug" className={`${inputClass} font-mono`} value={form.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} />
            <FieldError message={errors.slug} />
          </div>
          <div>
            <label className={labelClass} htmlFor="cat-parent">{bn ? "প্যারেন্ট ক্যাটাগরি" : "Parent category"}</label>
            <select id="cat-parent" className={inputClass} value={form.parentId} onChange={(e) => set("parentId", e.target.value)}>
              <option value="">{bn ? "— শীর্ষ স্তর —" : "— Top level —"}</option>
              {parentOptions.map((c) => (
                <option key={c.id} value={c.id}>{categoryOptionLabel(c)}</option>
              ))}
            </select>
            <FieldError message={errors.parent_id} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ImageUploadField label={bn ? "ছবি" : "Image"} url={imageUrl} purpose="category" error={errors.image_path} onChange={(path, url) => { setImageUrl(url); setForm((f) => ({ ...f, imagePath: path, removeImage: path === "" })); }} />
          <ImageUploadField label={bn ? "ব্যানার" : "Banner"} url={bannerUrl} purpose="category" error={errors.banner_path} onChange={(path, url) => { setBannerUrl(url); setForm((f) => ({ ...f, bannerPath: path, removeBanner: path === "" })); }} />
        </div>

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className={labelClass} htmlFor="cat-meta-title">SEO title</label>
            <input id="cat-meta-title" className={inputClass} maxLength={255} value={form.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} />
            <FieldError message={errors.meta_title} />
          </div>
          <div>
            <label className={labelClass} htmlFor="cat-meta-desc">SEO description</label>
            <textarea id="cat-meta-desc" rows={2} maxLength={500} className={inputClass} value={form.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} />
            <FieldError message={errors.meta_description} />
          </div>
        </div>

        <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} className="accent-emerald-600" />
          {bn ? "সক্রিয় (দোকানে দেখানো হবে)" : "Active (shown in the store)"}
        </label>

        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{bn ? "বাতিল" : "Cancel"}</button>
          <button type="submit" disabled={busy} className={primaryButton}>{busy ? (bn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : bn ? "সংরক্ষণ" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
