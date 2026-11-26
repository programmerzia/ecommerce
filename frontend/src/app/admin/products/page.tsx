"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Edit, ExternalLink, Search, Check, Download, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ProductFormModal } from "@/components/admin/ProductFormModal";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  adminCatalog,
  categoryOptionLabel,
  formatMoney,
  PRODUCT_STATUSES,
  type AdminAttribute,
  type AdminBrand,
  type AdminCategory,
  type AdminProduct,
  type PaginationMeta,
  type ProductStatus,
} from "@/lib/api";

const PER_PAGE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const PLACEHOLDER = "/placeholder-product.svg";

const STATUS_STYLE: Record<ProductStatus, string> = {
  active: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800",
  draft: "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800",
  archived: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700",
};

const csvCell = (value: string | number): string => `"${String(value).replace(/"/g, '""')}"`;

export default function AdminProductsPage() {
  const { can } = useStaff();
  const toast = useToast();

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProductStatus | "all">("all");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [attributes, setAttributes] = useState<AdminAttribute[]>([]);

  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const flash = (message: string) => {
    setSuccessToast(message);
    setTimeout(() => setSuccessToast(null), 2500);
  };

  // Pickers: categories, brands and attributes once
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

  // Search waits for the typing to stop
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    adminCatalog
      .products({
        q: search,
        status: status === "all" ? undefined : status,
        categoryId: categoryId ? Number(categoryId) : undefined,
        brandId: brandId ? Number(brandId) : undefined,
        page,
        perPage: PER_PAGE,
      })
      .then((result) => {
        if (cancelled) return;
        setProducts(result.items);
        setMeta(result.meta);
      })
      .catch((e) => !cancelled && toast.error(e))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status, categoryId, brandId, page, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const changeStatus = async (product: AdminProduct, next: ProductStatus) => {
    if (next === product.status) return;
    setBusyId(product.id);
    try {
      const updated = await adminCatalog.setStatus(product.id, next);
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      flash(`"${product.name_en}" is now ${next}.`);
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
      reload();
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

  const exportCsv = () => {
    const rows = products.flatMap((p) =>
      p.variants.map((v) => [p.id, p.name_en, p.status, p.category.name_en, p.brand?.name_en ?? "", v.sku, v.regular_price.amount / 100, v.selling_price.amount / 100].map(csvCell).join(",")),
    );
    const csv = ["Product ID,Name,Status,Category,Brand,SKU,Regular price (BDT),Selling price (BDT)", ...rows].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `products-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flash("This page of the catalog exported as CSV.");
  };

  const statusChips: { id: ProductStatus | "all"; label: string }[] = [
    { id: "all", label: meta && status === "all" ? `All (${meta.total})` : "All" },
    ...PRODUCT_STATUSES.map((s) => ({ id: s, label: s[0].toUpperCase() + s.slice(1) })),
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header with Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Catalog & Merchandising</span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">Products & Variants Management</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {meta ? `${meta.total} catalog items` : "Loading catalog..."} • stock is managed under Inventory
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={exportCsv}
            disabled={products.length === 0}
            className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs px-3.5 py-2.5 rounded-xl transition shadow-subtle disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-slate-400" />
            <span>Export CSV</span>
          </button>

          {can("catalog.manage") && (
            <button
              onClick={() => {
                setEditing(null);
                setShowForm(true);
              }}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Product</span>
            </button>
          )}
        </div>
      </div>

      {/* Success Notification Banner */}
      {successToast && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm flex items-center justify-between animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{successToast}</span>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 shadow-subtle transition-colors">
        {/* Status Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {statusChips.map((chip) => {
            const isActive = status === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setStatus(chip.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                  isActive
                    ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm"
                    : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Category, Brand & Search Input */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-auto bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-white px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {categoryOptionLabel(c)}
              </option>
            ))}
          </select>

          <select
            value={brandId}
            onChange={(e) => {
              setBrandId(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-auto bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-white px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500"
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name_en}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search title, brand, SKU..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Products Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-subtle transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Product Details</th>
                <th className="py-3.5 px-4">Category & Brand</th>
                <th className="py-3.5 px-4">Variants & SKUs</th>
                <th className="py-3.5 px-4">Pricing</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80" aria-busy={loading}>
              {loading && products.length === 0
                ? [0, 1, 2, 3].map((i) => (
                    <tr key={i}>
                      <td colSpan={6} className="py-3.5 px-4">
                        <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                      </td>
                    </tr>
                  ))
                : products.map((product) => {
                    const regularMax = Math.max(...product.variants.map((v) => v.regular_price.amount));
                    const cheapest = product.min_price;
                    const image = product.images[0];

                    return (
                      <tr key={product.id} className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition ${loading ? "opacity-60" : ""}`}>
                        {/* Thumbnail & Title */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={image?.thumbnail_url ?? image?.url ?? PLACEHOLDER} alt={product.name_en} className="w-full h-full object-cover" />
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 dark:text-white line-clamp-1">{product.name_en}</p>
                              <p className="text-slate-500 dark:text-slate-400 text-[11px] line-clamp-1">{product.name_bn}</p>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">/{product.slug}</p>
                            </div>
                          </div>
                        </td>

                        {/* Category & Brand */}
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-900 dark:text-white">{product.brand?.name_en ?? "No brand"}</p>
                          <p className="text-slate-500 dark:text-slate-400 text-[11px]">{product.category.name_en}</p>
                        </td>

                        {/* Variants */}
                        <td className="py-3.5 px-4">
                          <span className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 px-2 py-0.5 rounded text-[11px] font-mono font-bold">
                            {product.variants.length} variant(s)
                          </span>
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[150px]">{product.variants[0]?.sku}</p>
                        </td>

                        {/* Selling Price */}
                        <td className="py-3.5 px-4">
                          <p className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                            {cheapest ? formatMoney(cheapest, "en") : "-"}
                            {product.max_price && cheapest && product.max_price.amount > cheapest.amount ? <span className="text-[10px] font-semibold text-slate-400"> +</span> : null}
                          </p>
                          {cheapest && regularMax > cheapest.amount && (
                            <p className="font-mono text-slate-400 line-through text-[11px]">{formatMoney({ amount: regularMax, currency: "BDT" }, "en")}</p>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4">
                          <select
                            value={product.status}
                            onChange={(e) => void changeStatus(product, e.target.value as ProductStatus)}
                            disabled={!can("catalog.manage") || busyId === product.id}
                            aria-label={`Status of ${product.name_en}`}
                            className={`px-3 py-1 rounded-full text-[10px] font-bold border shadow-subtle disabled:opacity-70 ${STATUS_STYLE[product.status]}`}
                          >
                            {PRODUCT_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s[0].toUpperCase() + s.slice(1)}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {can("catalog.manage") && (
                            <button
                              onClick={() => {
                                setEditing(product);
                                setShowForm(true);
                              }}
                              className="text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-flex items-center gap-1 text-xs font-bold"
                              title="Edit Price & Variants"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}

                          {can("catalog.manage") && (
                            <button
                              onClick={() => setDeleting(product)}
                              disabled={busyId === product.id}
                              className="text-slate-400 hover:text-red-500 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-block"
                              title="Delete product"
                              aria-label={`Delete ${product.name_en}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <Link
                            href={`/products/${product.slug}`}
                            target="_blank"
                            className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-block"
                            title="Preview Public PDP"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
              {!loading && products.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No products match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Page {meta.current_page} of {meta.last_page} • {meta.total} products
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                disabled={page >= meta.last_page || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / edit */}
      {showForm && (
        <ProductFormModal
          product={editing}
          categories={categories}
          brands={brands}
          attributes={attributes}
          onClose={() => setShowForm(false)}
          onSaved={() => reload()}
        />
      )}

      {/* Delete confirmation */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Delete this product?</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <strong className="text-slate-800 dark:text-slate-200">{deleting.name_en}</strong> disappears from the catalog. A product whose variants still hold stock cannot be deleted: set its status to Archived instead, or bring the stock to zero first. Past orders keep their own copy.
            </p>
            <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <button onClick={() => setDeleting(null)} className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold">
                Cancel
              </button>
              <button
                onClick={() => void confirmDelete()}
                disabled={busyId === deleting.id}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition shadow-sm active:scale-95 disabled:opacity-60"
              >
                Delete product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
