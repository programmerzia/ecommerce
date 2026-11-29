"use client";

import React from "react";
import { X } from "lucide-react";
import { ProductForm, type ProductFormProps } from "@/components/admin/ProductForm";

/** The quick-edit modal around <ProductForm>. The full editor is the page /admin/products/[id]. */
export function ProductFormModal(props: Omit<ProductFormProps, "section" | "onSaved" | "className"> & { onSaved: (product: ProductFormProps["product"] & object) => void }) {
  const { product, onClose, onSaved } = props;
  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-3xl w-full p-6 space-y-4 my-4">
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              {product ? "Catalog Product Editor" : "Catalog Inventory Expansion"}
            </span>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{product ? "Edit Product" : "Add New Catalog Product"}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {product ? product.name_en : "Variants carry price and SKU. Set the status to Active to make it discoverable on the storefront."}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <ProductForm
          {...props}
          onSaved={(saved, final) => {
            onSaved(saved);
            if (final) onClose();
          }}
        />
      </div>
    </div>
  );
}
