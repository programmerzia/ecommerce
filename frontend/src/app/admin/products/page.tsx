"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Pencil, ExternalLink, Trash2, Zap, CopyPlus, FileUp } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { ProductFormModal } from "@/components/admin/ProductFormModal";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Tabs } from "@/components/admin/Tabs";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ConfirmDialog, FlashBar, NoPermission, PageHeading, filterInputClass, primaryButton, smallButton, useFlash, usePagedList } from "@/components/admin/ui";
import { BulkResultDialog } from "@/components/admin/BulkResultDialog";
import { ExportButton } from "@/components/admin/ExportButton";
import { ImportDialog } from "@/components/admin/ImportDialog";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import {
  ApiError,
  adminCatalog,
  bulkHeadline,
  categoryOptionLabel,
  formatMoney,
  productExportQuery,
  productImportReport,
  productImportTemplate,
  PRODUCT_STATUSES,
  summariseBulk,
  type AdminAttribute,
  type AdminBrand,
  type AdminCategory,
  type AdminProduct,
  type BulkSummary,
  type ProductBulkAction,
  type ProductStatus,
} from "@/lib/api";

const PLACEHOLDER = "/placeholder-product.svg";

type BulkConfirm = { action: ProductBulkAction; ids: number[]; categoryId?: number; brandId?: number | null; text: string };

export default function AdminProductsPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const bn = language === "bn";
  const lang = bn ? "bn" : "en";
  const canManage = can("catalog.manage");
  const canView = can("catalog.view");

  const [status, setStatus] = useState<ProductStatus | "all">("all");
  const list = usePagedList(
    (page, signal, { sort, filters }) =>
      adminCatalog.products({
        q: filters.q,
        status: status === "all" ? undefined : status,
        categoryId: filters.category ? Number(filters.category) : undefined,
        brandId: filters.brand ? Number(filters.brand) : undefined,
        stock: filters.stock as "" | "in" | "low" | "out",
        minPrice: filters.min_price,
        maxPrice: filters.max_price,
        featured: filters.featured === "1",
        sort,
        page,
        perPage: 20,
      }),
    status,
    canView,
    { initialSort: "" },
  );

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [attributes, setAttributes] = useState<AdminAttribute[]>([]);
  const [selected, setSelected] = useState<(string | number)[]>([]);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [flashMessage, flash] = useFlash();
  const [bulkConfirm, setBulkConfirm] = useState<BulkConfirm | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkSummary | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    Promise.all([adminCatalog.categories(), adminCatalog.brands(), adminCatalog.attributes()])
      .then(([c, b, a]) => {
        setCategories(c);
        setBrands(b);
        setAttributes(a);
      })
      .catch((e) => toast.error(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new page of results or another filter drops the selection (the keys belong to rows that are gone).
  useEffect(() => setSelected([]), [list.items]);

  const changeStatus = async (product: AdminProduct, next: ProductStatus) => {
    if (next === product.status) return;
    setBusyId(product.id);
    try {
      const updated = await adminCatalog.setStatus(product.id, next);
      list.setItems((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      flash(`"${product.name_en}" is now ${next}.`);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusyId(null);
    }
  };

  /** One call for the whole selection: each product is tried on its own and the answer lists what failed. */
  const runBulk = async (request: BulkConfirm) => {
    setBulkBusy(true);
    try {
      const response = await adminCatalog.bulk(request.ids, request.action, { categoryId: request.categoryId, brandId: request.brandId });
      const names = new Map(list.items.map((p) => [p.id, p.name_en]));
      const summary = summariseBulk(response, (id) => names.get(Number(id)) ?? `#${id}`);
      setBulkResult(summary);
      if (summary.succeeded > 0) flash(bulkHeadline(summary, lang));
      setBulkConfirm(null);
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBulkBusy(false);
    }
  };

  const duplicate = async (product: AdminProduct) => {
    setBusyId(product.id);
    try {
      const copy = await adminCatalog.duplicate(product.id);
      flash(`"${product.name_en}" copied as a draft. Add images and stock to the copy.`);
      router.push(`/admin/products/${copy.id}`);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setBusyId(target.id);
    try {
      await adminCatalog.deleteProduct(target.id);
      setDeleting(null);
      flash(`"${target.name_en}" deleted.`);
      list.reload();
    } catch (e) {
      if (e instanceof ApiError && e.code === "VARIANT_HAS_STOCK") {
        const skus = Array.isArray(e.errors?.skus) ? ` SKUs: ${(e.errors?.skus as string[]).join(", ")}.` : "";
        toast.error({ code: e.code, status: e.status, message: `${e.message}${skus}` });
      } else {
        toast.error(e);
      }
      setDeleting(null);
    } finally {
      setBusyId(null);
    }
  };

  const columns: Column<AdminProduct>[] = [
    {
      key: "product",
      header: { en: "Product", bn: "প্রোডাক্ট" },
      sortKey: "name_en",
      cell: (product) => {
        const image = product.images[0];
        return (
          <div className="flex items-center gap-3 min-w-[14rem]">
            <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image?.thumbnail_url ?? image?.url ?? PLACEHOLDER} alt="" className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0">
              <Link href={`/admin/products/${product.id}`} onClick={(e) => e.stopPropagation()} className="font-bold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 line-clamp-1">
                {bn ? product.name_bn : product.name_en}
              </Link>
              <p className="text-slate-500 dark:text-slate-400 text-[11px] line-clamp-1">{bn ? product.name_en : product.name_bn}</p>
              <p className="text-[10px] text-slate-400 font-mono">/{product.slug}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "category",
      header: { en: "Category & brand", bn: "ক্যাটাগরি ও ব্র্যান্ড" },
      cell: (p) => (
        <div>
          <p className="font-bold text-slate-900 dark:text-white">{p.brand?.name_en ?? (bn ? "ব্র্যান্ড নেই" : "No brand")}</p>
          <p className="text-slate-500 dark:text-slate-400 text-[11px]">{p.category.name_en}</p>
        </div>
      ),
    },
    {
      key: "variants",
      header: { en: "Variants", bn: "ভ্যারিয়েন্ট" },
      cell: (p) => (
        <div>
          <span className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2 py-0.5 rounded text-[11px] font-mono font-bold">{p.variants.length}</span>
          <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[9rem]">{p.variants[0]?.sku}</p>
        </div>
      ),
    },
    {
      key: "price",
      header: { en: "Price", bn: "দাম" },
      sortKey: "min_price",
      align: "right",
      cell: (p) => {
        const regularMax = Math.max(...p.variants.map((v) => v.regular_price.amount));
        return (
          <div>
            <p className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm whitespace-nowrap">
              {p.min_price ? formatMoney(p.min_price, lang) : "-"}
              {p.max_price && p.min_price && p.max_price.amount > p.min_price.amount ? <span className="text-[10px] font-semibold text-slate-400"> +</span> : null}
            </p>
            {p.min_price && regularMax > p.min_price.amount && <p className="font-mono text-slate-400 line-through text-[11px]">{formatMoney({ amount: regularMax, currency: "BDT" }, lang)}</p>}
          </div>
        );
      },
    },
    { key: "sold", header: { en: "Sold", bn: "বিক্রি" }, sortKey: "sold_count", align: "right", cell: (p) => <span className="font-mono">{p.sold_count}</span> },
    {
      key: "status",
      header: { en: "Status", bn: "অবস্থা" },
      sortKey: "status",
      cell: (p) =>
        canManage ? (
          <select
            value={p.status}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => void changeStatus(p, e.target.value as ProductStatus)}
            disabled={busyId === p.id}
            aria-label={`Status of ${p.name_en}`}
            className="px-2 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-70"
          >
            {PRODUCT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        ) : (
          <StatusBadge status={p.status} />
        ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (p) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {canManage && (
            <>
              <Link href={`/admin/products/${p.id}`} className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800" title="Open full editor" aria-label={`Edit ${p.name_en}`}>
                <Pencil className="w-3.5 h-3.5" />
              </Link>
              <button type="button" onClick={() => void duplicate(p)} disabled={busyId === p.id} className="p-2 rounded-xl text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800" title="Duplicate (as a draft)" aria-label={`Duplicate ${p.name_en}`} data-testid={`product-duplicate-${p.id}`}>
                <CopyPlus className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => { setEditing(p); setShowForm(true); }} className="p-2 rounded-xl text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800" title="Quick edit" aria-label={`Quick edit ${p.name_en}`}>
                <Zap className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setDeleting(p)} disabled={busyId === p.id} className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Delete product" aria-label={`Delete ${p.name_en}`}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <Link href={`/products/${p.slug}`} target="_blank" className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800" title="Preview public page" aria-label="Preview">
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  if (!canView) return <NoPermission what="view products" />;

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <PageHeading
        eyebrow={bn ? "ক্যাটালগ ও মার্চেন্ডাইজিং" : "Catalog & merchandising"}
        title={bn ? "প্রোডাক্ট ও ভ্যারিয়েন্ট" : "Products & variants"}
        subtitle={`${list.meta ? `${list.meta.total} ${bn ? "টি প্রোডাক্ট" : "catalog items"}` : bn ? "লোড হচ্ছে..." : "Loading catalog..."} • ${bn ? "স্টক ইনভেন্টরিতে" : "stock is managed under Inventory"}`}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <ExportButton path="/admin/products/export" query={productExportQuery({ q: list.filters.q, status: status === "all" ? undefined : status, categoryId: list.filters.category ? Number(list.filters.category) : undefined, brandId: list.filters.brand ? Number(list.filters.brand) : undefined, stock: list.filters.stock as "" | "in" | "low" | "out", minPrice: list.filters.min_price, maxPrice: list.filters.max_price, featured: list.filters.featured === "1", sort: list.sort })} filename="products.csv" label={{ en: "Export CSV", bn: "সিএসভি এক্সপোর্ট" }} visible={canView} />
            {canManage && (
              <button type="button" onClick={() => setImporting(true)} className={`${smallButton} inline-flex items-center gap-1.5 py-2.5`} data-testid="product-import">
                <FileUp className="w-4 h-4 text-slate-400" /> {bn ? "সিএসভি ইমপোর্ট" : "Import CSV"}
              </button>
            )}
            {canManage && (
              <Link href="/admin/products/new" className={primaryButton} data-testid="product-create">
                <Plus className="w-4 h-4" /> <span>{bn ? "নতুন প্রোডাক্ট" : "Add product"}</span>
              </Link>
            )}
          </div>
        }
      />
      <FlashBar message={flashMessage} />

      <Tabs
        value={status}
        onChange={(s) => setStatus(s as ProductStatus | "all")}
        label={{ en: "Product status", bn: "প্রোডাক্টের অবস্থা" }}
        tabs={[
          { id: "all", label: { en: "All", bn: "সব" }, count: status === "all" ? list.meta?.total : undefined },
          ...PRODUCT_STATUSES.map((s) => ({ id: s, label: s[0].toUpperCase() + s.slice(1) })),
        ]}
      />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Search title, brand, SKU...", bn: "নাম, ব্র্যান্ড, এসকেইউ..." } }}
        selects={[
          { key: "category", label: { en: "Category", bn: "ক্যাটাগরি" }, options: categories.map((c) => ({ value: String(c.id), label: categoryOptionLabel(c) })) },
          { key: "brand", label: { en: "Brand", bn: "ব্র্যান্ড" }, options: brands.map((b) => ({ value: String(b.id), label: b.name_en })) },
          { key: "stock", label: { en: "Stock", bn: "স্টক" }, allLabel: { en: "Any stock", bn: "যেকোনো স্টক" }, options: [{ value: "in", label: { en: "In stock", bn: "স্টকে আছে" } }, { value: "low", label: { en: "Low stock", bn: "কম স্টক" } }, { value: "out", label: { en: "Out of stock", bn: "স্টক শেষ" } }] },
        ]}
        extra={
          <>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              {bn ? "দাম ৳" : "Price ৳"}
              <input inputMode="decimal" value={list.filters.min_price ?? ""} onChange={(e) => list.setFilter("min_price", e.target.value)} placeholder={bn ? "থেকে" : "min"} aria-label={bn ? "ন্যূনতম দাম" : "Minimum price"} className={`${filterInputClass} w-20 font-mono`} />
              –
              <input inputMode="decimal" value={list.filters.max_price ?? ""} onChange={(e) => list.setFilter("max_price", e.target.value)} placeholder={bn ? "পর্যন্ত" : "max"} aria-label={bn ? "সর্বোচ্চ দাম" : "Maximum price"} className={`${filterInputClass} w-20 font-mono`} />
            </span>
            <button type="button" onClick={() => list.setFilter("featured", list.filters.featured === "1" ? "" : "1")} aria-pressed={list.filters.featured === "1"} data-testid="filter-featured" className={`px-3 py-2 rounded-xl text-xs font-bold transition ${list.filters.featured === "1" ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
              {bn ? "ফিচারড" : "Featured"}
            </button>
          </>
        }
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          columns={columns}
          rows={list.items}
          rowKey={(p) => p.id}
          loading={list.loading}
          sort={list.sort}
          onSortChange={list.setSort}
          meta={list.meta}
          onPage={list.setPage}
          onRowClick={(p) => router.push(`/admin/products/${p.id}`)}
          selectable={canManage}
          selected={selected}
          onSelectionChange={setSelected}
          bulkActions={(rows) => {
            const ids = rows.map((r) => r.id);
            const ask = (action: ProductBulkAction, text: string, extra: { categoryId?: number; brandId?: number | null } = {}) => setBulkConfirm({ action, ids, text, ...extra });
            return (
              <>
                <button type="button" onClick={() => ask("activate", bn ? "সক্রিয় করবেন?" : `Set ${ids.length} product(s) active?`)} className={smallButton} data-testid="bulk-activate">{bn ? "সক্রিয় করুন" : "Activate"}</button>
                <button type="button" onClick={() => ask("deactivate", bn ? "আর্কাইভ করবেন?" : `Archive ${ids.length} product(s)? They leave the storefront.`)} className={smallButton} data-testid="bulk-deactivate">{bn ? "আর্কাইভ" : "Deactivate"}</button>
                <select aria-label={bn ? "ক্যাটাগরি সেট" : "Set category"} value="" onChange={(e) => { const c = categories.find((x) => String(x.id) === e.target.value); if (c) ask("set_category", `Move ${ids.length} product(s) to "${c.name_en}"?`, { categoryId: c.id }); }} className={filterInputClass} data-testid="bulk-category">
                  <option value="">{bn ? "ক্যাটাগরি সেট..." : "Set category..."}</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{categoryOptionLabel(c)}</option>)}
                </select>
                <select aria-label={bn ? "ব্র্যান্ড সেট" : "Set brand"} value="" onChange={(e) => { const v = e.target.value; if (!v) return; if (v === "none") ask("set_brand", `Remove the brand from ${ids.length} product(s)?`, { brandId: null }); else { const b = brands.find((x) => String(x.id) === v); if (b) ask("set_brand", `Set the brand of ${ids.length} product(s) to "${b.name_en}"?`, { brandId: b.id }); } }} className={filterInputClass} data-testid="bulk-brand">
                  <option value="">{bn ? "ব্র্যান্ড সেট..." : "Set brand..."}</option>
                  <option value="none">{bn ? "ব্র্যান্ড সরান" : "No brand"}</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name_en}</option>)}
                </select>
                <button type="button" onClick={() => ask("delete", `Delete ${ids.length} product(s)? A product whose variants hold stock cannot be deleted; it is listed in the result.`)} className={`${smallButton} text-rose-700 dark:text-rose-400`} data-testid="bulk-delete">{bn ? "মুছুন" : "Delete"}</button>
              </>
            );
          }}
          caption={{ en: "Products", bn: "প্রোডাক্ট" }}
          emptyTitle={{ en: "No products match these filters", bn: "ফিল্টারের সাথে কোনো প্রোডাক্ট মেলেনি" }}
          emptyAction={canManage ? <Link href="/admin/products/new" className={primaryButton}><Plus className="w-4 h-4" /> {bn ? "নতুন প্রোডাক্ট" : "Add product"}</Link> : undefined}
        />
      )}

      {showForm && <ProductFormModal product={editing} categories={categories} brands={brands} attributes={attributes} onClose={() => setShowForm(false)} onSaved={() => list.reload()} />}

      {bulkConfirm && (
        <ConfirmDialog title={bn ? "নির্বাচিত প্রোডাক্টে প্রয়োগ?" : "Apply to the selected products?"} confirmLabel={bn ? "নিশ্চিত" : "Yes, apply"} danger={bulkConfirm.action === "delete"} busy={bulkBusy} onConfirm={() => void runBulk(bulkConfirm)} onClose={() => setBulkConfirm(null)}>
          <p data-testid="bulk-confirm-text">{bulkConfirm.text}</p>
        </ConfirmDialog>
      )}
      {bulkResult && <BulkResultDialog summary={bulkResult} title={{ en: "Bulk action on products", bn: "প্রোডাক্টে বাল্ক অ্যাকশন" }} onClose={() => setBulkResult(null)} />}
      {importing && (
        <ImportDialog
          title={{ en: "Import products from CSV", bn: "সিএসভি থেকে প্রোডাক্ট ইমপোর্ট" }}
          hint={{ en: "Same columns as the export (up to 1000 rows). Only sku is required: a known SKU updates prices and names, a new SKU creates a draft product. Stock never changes.", bn: "এক্সপোর্টের মতোই কলাম (সর্বোচ্চ ১০০০ সারি)। শুধু sku আবশ্যক: পরিচিত SKU দাম ও নাম আপডেট করে, নতুন SKU ড্রাফট প্রোডাক্ট বানায়। স্টক বদলায় না।" }}
          template={{ filename: "products-import.csv", text: productImportTemplate() }}
          run={async (file, _mode, dryRun) => productImportReport(await adminCatalog.importCsv(file, dryRun))}
          onApplied={(report) => {
            flash(`Import applied: ${report.applied} row(s) written${report.errorRows ? `, ${report.errorRows} with errors` : ""}.`);
            list.reload();
          }}
          onClose={() => setImporting(false)}
        />
      )}

      {deleting && (
        <ConfirmDialog title="Delete this product?" confirmLabel="Delete product" busy={busyId === deleting.id} onConfirm={() => void confirmDelete()} onClose={() => setDeleting(null)}>
          <p>
            <strong>{deleting.name_en}</strong> disappears from the catalog. A product whose variants still hold stock cannot be deleted: set its status to Archived instead, or bring the stock to zero first. Past orders keep their own copy.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
