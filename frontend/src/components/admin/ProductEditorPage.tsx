"use client";

/**
 * ProductEditorPage: the full-page product editor behind /admin/products/new and /admin/products/[id].
 * Tabs: General, Variants and pricing, Images (all one <ProductForm>, so nothing typed is lost when switching tabs) and Stock
 * (read-only figures per variant from the inventory API, linking to the inventory screen where stock is changed).
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { useLocale } from "@/context/LocaleContext";
import { useStaff } from "@/context/StaffContext";
import { adminCatalog, adminInventory, serializeError, type AdminAttribute, type AdminBrand, type AdminCategory, type AdminInventoryRow, type AdminProduct, type SerializedApiError } from "@/lib/api";
import { ProductForm, type ProductFormSection } from "./ProductForm";
import { Tabs } from "./Tabs";
import { StatusBadge } from "./StatusBadge";
import { EmptyState } from "./EmptyState";
import { NoPermission, cardClass } from "./ui";

type TabId = ProductFormSection | "stock";

export function ProductEditorPage({ productId }: { productId: number | null }) {
  const { can } = useStaff();
  const { language } = useLocale();
  const router = useRouter();
  const bn = language === "bn";
  const [tab, setTab] = useState<TabId>("general");
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [loading, setLoading] = useState(productId !== null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [attributes, setAttributes] = useState<AdminAttribute[]>([]);
  const [pickersReady, setPickersReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([adminCatalog.categories(), adminCatalog.brands(), adminCatalog.attributes(), productId === null ? Promise.resolve(null) : adminCatalog.product(productId)])
      .then(([c, b, a, p]) => {
        if (cancelled) return;
        setCategories(c);
        setBrands(b);
        setAttributes(a);
        setProduct(p);
        setPickersReady(true);
        setError(null);
      })
      .catch((e) => !cancelled && setError(serializeError(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (!can("catalog.view")) return <NoPermission what="view products" />;
  if (!can("catalog.manage")) {
    // Viewing is allowed; editing is not. The form is not shown to staff who cannot save it.
    return <NoPermission what="edit products" />;
  }

  const tabs = [
    { id: "general", label: { en: "General", bn: "সাধারণ" } },
    { id: "variants", label: { en: "Variants and pricing", bn: "ভ্যারিয়েন্ট ও দাম" } },
    { id: "images", label: { en: "Images", bn: "ছবি" } },
    { id: "seo", label: { en: "SEO", bn: "এসইও" } },
    { id: "stock", label: { en: "Stock", bn: "স্টক" }, disabled: productId === null },
  ];

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
        <ArrowLeft className="w-4 h-4" /> {bn ? "সব প্রোডাক্ট" : "All products"}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">{productId === null ? (bn ? "নতুন প্রোডাক্ট" : "New product") : bn ? "প্রোডাক্ট এডিটর" : "Product editor"}</span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">{product ? product.name_en : bn ? "নতুন প্রোডাক্ট" : "Add a product"}</h1>
          {product && (
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-1">
              <StatusBadge status={product.status} /> <span className="font-mono">/{product.slug}</span>
            </p>
          )}
        </div>
        {product && (
          <Link href={`/products/${product.slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
            <ExternalLink className="w-3.5 h-3.5" /> {bn ? "দোকানে দেখুন" : "View in store"}
          </Link>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => window.location.reload()} />
      ) : loading || !pickersReady ? (
        <div className="h-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />
      ) : (
        <>
          {productId !== null && <Tabs tabs={tabs} value={tab} onChange={(t) => setTab(t as TabId)} panelId="product-panel" label={{ en: "Product sections", bn: "প্রোডাক্টের অংশ" }} />}
          <div id="product-panel" role="tabpanel" className={`${cardClass} p-3.5 sm:p-5`}>
            {/* One mounted form: switching tabs only changes which section it shows, so typed values stay. */}
            <div hidden={tab === "stock"}>
              <ProductForm
                product={product}
                categories={categories}
                brands={brands}
                attributes={attributes}
                section={tab === "stock" ? "general" : tab}
                onSectionChange={(next) => {
                  setTab(next);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                wizard={productId === null}
                canStock={can("inventory.adjust")}
                onClose={() => router.push("/admin/products")}
                onSaved={(saved, final) => {
                  setProduct(saved);
                  if (final && productId === null) router.replace(`/admin/products/${saved.id}`);
                }}
              />
            </div>
            {tab === "stock" && product && <StockTab product={product} canAdjust={can("inventory.view")} />}
          </div>
        </>
      )}
    </div>
  );
}

function StockTab({ product, canAdjust }: { product: AdminProduct; canAdjust: boolean }) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [rows, setRows] = useState<AdminInventoryRow[] | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);

  useEffect(() => {
    if (!canAdjust) return;
    let cancelled = false;
    // The inventory list searches by SKU; one query per variant, then keep this product's rows.
    Promise.all(product.variants.map((v) => adminInventory.list({ q: v.sku, perPage: 20 })))
      .then((results) => {
        if (cancelled) return;
        const wanted = new Set(product.variants.map((v) => v.id));
        const seen = new Map<number, AdminInventoryRow>();
        for (const r of results) for (const row of r.items) if (wanted.has(row.variant_id)) seen.set(row.variant_id, row);
        setRows(product.variants.map((v) => seen.get(v.id)).filter((r): r is AdminInventoryRow => Boolean(r)));
      })
      .catch((e) => !cancelled && setError(serializeError(e)));
    return () => {
      cancelled = true;
    };
  }, [product, canAdjust]);

  if (!canAdjust) return <NoPermission what="view stock" />;
  if (error) return <ErrorState error={error} />;
  if (!rows) return <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />;
  if (rows.length === 0) return <EmptyState title={{ en: "No stock records yet", bn: "এখনও কোনো স্টক রেকর্ড নেই" }} />;

  return (
    <div className="space-y-3 text-xs">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="text-[10px] uppercase text-slate-500 text-left">
            <tr>
              <th className="py-2 pr-3">SKU</th>
              <th className="py-2 px-3 text-right">{bn ? "হাতে" : "On hand"}</th>
              <th className="py-2 px-3 text-right">{bn ? "রিজার্ভ" : "Reserved"}</th>
              <th className="py-2 px-3 text-right">{bn ? "বিক্রয়যোগ্য" : "Available"}</th>
              <th className="py-2 pl-3">{bn ? "অবস্থা" : "State"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((r) => (
              <tr key={r.variant_id}>
                <td className="py-2 pr-3 font-mono font-bold">{r.sku}</td>
                <td className="py-2 px-3 text-right font-mono">{r.on_hand}</td>
                <td className="py-2 px-3 text-right font-mono">{r.reserved}</td>
                <td className="py-2 px-3 text-right font-mono font-bold">{r.available}</td>
                <td className="py-2 pl-3">
                  <StatusBadge status={r.is_out_of_stock ? "out_of_stock" : r.is_low_stock ? "low_stock" : "in_stock"} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Link href={`/admin/inventory?q=${encodeURIComponent(product.variants[0]?.sku ?? "")}`} className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
        {bn ? "স্টক বদলাতে ইনভেন্টরিতে যান" : "Receive or adjust stock in Inventory"} →
      </Link>
    </div>
  );
}
