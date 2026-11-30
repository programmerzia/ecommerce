"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Check, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ProductSeoFields } from "./ProductSeoFields";
import {
  ApiError,
  adminCatalog,
  adminInventory,
  categoryOptionLabel,
  emptyProductForm,
  emptyVariantForm,
  firstFieldErrors,
  PRODUCT_STATUSES,
  productFormToPayload,
  productToForm,
  slugify,
  type AdminAttribute,
  type AdminBrand,
  type AdminCategory,
  type AdminImage,
  type AdminProduct,
  type ProductForm,
  type VariantForm,
} from "@/lib/api";

const inputClass =
  "w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500";
const labelClass = "block text-slate-700 dark:text-slate-300 font-bold mb-1";

export type ProductFormSection = "general" | "variants" | "images" | "seo";

export interface ProductFormProps {
  /** null creates a product; otherwise edits it. */
  product: AdminProduct | null;
  categories: AdminCategory[];
  brands: AdminBrand[];
  attributes: AdminAttribute[];
  /** Cancel / close. The modal closes itself; the full page goes back to the list. */
  onClose: () => void;
  /** Called after any successful write so the list can reload. `final` is true after Save (the form is done), false after an image change. */
  onSaved: (product: AdminProduct, final: boolean) => void;
  /**
   * "stacked" (modal): all sections one under another.
   * "section": render only this section (the full page puts each in a tab); the Save bar is shown on every section because the
   * state is shared, so switching tabs keeps what was typed.
   */
  section?: ProductFormSection;
  /** Tell the parent to show another section (after Next, Back, or a failed save whose first error is elsewhere). */
  onSectionChange?: (section: ProductFormSection) => void;
  /** Creating on the full page: sections become numbered steps with Back and Next, each step checked before moving on. */
  wizard?: boolean;
  /** Staff may receive stock: a new product can be given its opening quantity per variant. */
  canStock?: boolean;
  /** Render the form only, without the page chrome of the modal. Always true here; kept for clarity. */
  className?: string;
}

const STEPS: { id: ProductFormSection; label: string; hint: string }[] = [
  { id: "general", label: "General", hint: "Name and category" },
  { id: "variants", label: "Price and stock", hint: "SKU, price, quantity" },
  { id: "images", label: "Images", hint: "Optional" },
  { id: "seo", label: "SEO", hint: "Optional" },
];

/** Which section holds the input a field error belongs to. */
const sectionOfError = (field: string): ProductFormSection => (field.startsWith("variants") ? "variants" : field.startsWith("meta_") ? "seo" : "general");

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-[11px] font-medium text-red-500 mt-1">{message}</p> : null;
}

/**
 * The product form (create and edit): the one place that holds its logic, shared by ProductFormModal and the full pages
 * /admin/products/new and /admin/products/[id]. State lives here, so a parent that shows one `section` at a time must keep this
 * component mounted and only change `section` (use `<ProductFormSections>` below, which does exactly that).
 */
export function ProductForm({ product, categories, brands, attributes, onClose, onSaved, section, onSectionChange, wizard = false, canStock = false }: ProductFormProps) {
  const toast = useToast();
  const [form, setForm] = useState<ProductForm>(() => (product ? productToForm(product) : emptyProductForm()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [saved, setSaved] = useState<AdminProduct | null>(product);
  // Opening quantity per variant row, as typed. Only for a product that does not exist yet; afterwards stock is changed in Inventory.
  const [stocks, setStocks] = useState<string[]>([]);
  const stockEnabled = canStock && !saved;
  const steps = wizard && !saved;
  const stepIndex = Math.max(0, STEPS.findIndex((s) => s.id === section));

  // Images: an existing product manages its gallery live; a new one queues files to upload right after it is created.
  const [gallery, setGallery] = useState<AdminImage[]>(product?.images ?? []);
  const [queued, setQueued] = useState<File[]>([]);
  const [imageBusy, setImageBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const queuedPreviews = useMemo(() => queued.map((f) => URL.createObjectURL(f)), [queued]);
  useEffect(() => () => queuedPreviews.forEach((u) => URL.revokeObjectURL(u)), [queuedPreviews]);

  // An error goes away as soon as its field is edited; it is checked again on Next or Save.
  const snake = (key: string) => key.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
  const clearErrors = (fields: string[]) =>
    setErrors((current) => (fields.some((f) => f in current) ? Object.fromEntries(Object.entries(current).filter(([f]) => !fields.includes(f))) : current));

  const set = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    clearErrors([snake(key)]);
  };
  const setVariant = (index: number, changes: Partial<VariantForm>) => {
    setForm((f) => ({ ...f, variants: f.variants.map((v, i) => (i === index ? { ...v, ...changes } : v)) }));
    clearErrors(Object.keys(changes).map((k) => `variants.${index}.${k === "options" ? "attribute_value_ids" : snake(k)}`));
  };

  const chosenAttributes = attributes.filter((a) => form.attributeIds.includes(a.id));
  const toggleAttribute = (id: number) =>
    set("attributeIds", form.attributeIds.includes(id) ? form.attributeIds.filter((a) => a !== id) : [...form.attributeIds, id]);

  /** Shows the errors and, when the form is split into sections, opens the first section that has one. */
  const showErrors = (found: Record<string, string>, among: ProductFormSection[] = STEPS.map((s) => s.id)) => {
    setErrors(found);
    const first = among.find((id) => Object.keys(found).some((field) => sectionOfError(field) === id));
    if (first && section && first !== section) onSectionChange?.(first);
  };

  /** The whole form checked: the API payload when it is valid, and every field error when it is not. */
  const validate = () => {
    // An empty selling price means "no discount": it sells at the regular price.
    const prepared: ProductForm = { ...form, variants: form.variants.map((v) => (v.sellingPrice.trim() === "" ? { ...v, sellingPrice: v.regularPrice } : v)) };
    const result = productFormToPayload(prepared);
    const found: Record<string, string> = result.ok ? {} : { ...result.errors };
    // A blank selling price is not itself a mistake; the regular price above it carries the message.
    form.variants.forEach((v, i) => {
      if (v.sellingPrice.trim() === "") delete found[`variants.${i}.selling_price`];
    });
    if (stockEnabled) {
      form.variants.forEach((_, i) => {
        const typed = (stocks[i] ?? "").trim();
        if (typed !== "" && !/^\d{1,6}$/.test(typed)) found[`variants.${i}.opening_stock`] = "Enter a whole number, e.g. 25.";
      });
    }
    return { result, found };
  };

  /** Moves to another step. Going forward needs the steps before it to be valid; going back is always allowed. */
  const goTo = (target: ProductFormSection) => {
    const to = STEPS.findIndex((s) => s.id === target);
    if (to > stepIndex) {
      const before = STEPS.slice(0, to).map((s) => s.id);
      const { found } = validate();
      const blocking = Object.fromEntries(Object.entries(found).filter(([field]) => before.includes(sectionOfError(field))));
      if (Object.keys(blocking).length) {
        showErrors(blocking, before);
        return;
      }
    }
    setErrors({});
    // A first SKU is suggested from the slug so the step does not open on an empty required field.
    if (target === "variants" && form.variants.length > 0 && !form.variants[0].sku.trim() && form.slug.trim()) {
      setVariant(0, { sku: form.slug.trim().toUpperCase().slice(0, 40) });
    }
    onSectionChange?.(target);
  };

  const reportApiError = (e: unknown) => {
    if (e instanceof ApiError && e.code === "VARIANT_HAS_STOCK") {
      const skus = Array.isArray(e.errors?.skus) ? ` (${(e.errors?.skus as string[]).join(", ")})` : "";
      toast.error({ code: e.code, status: e.status, message: `${e.message}${skus}` });
      return;
    }
    if (e instanceof ApiError && e.code === "VALIDATION_FAILED") {
      showErrors(firstFieldErrors(e.errors));
      toast.error(e);
      return;
    }
    toast.error(e);
  };

  const uploadAndAttach = async (productId: number, files: File[]): Promise<AdminImage[] | null> => {
    let latest: AdminImage[] | null = null;
    for (const file of files) {
      try {
        const upload = await adminCatalog.upload(file, "product");
        latest = await adminCatalog.addImage(productId, upload.path);
      } catch (e) {
        reportApiError(e);
      }
    }
    return latest;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Enter inside a step moves on, like its Next button; only the last step creates.
    if (steps && stepIndex < STEPS.length - 1) goTo(STEPS[stepIndex + 1].id);
    else void save();
  };

  const save = async () => {
    const { result, found } = validate();
    if (!result.ok || Object.keys(found).length) {
      showErrors(found);
      const count = Object.keys(found).length;
      toast.error({ code: "VALIDATION_FAILED", status: 422, message: `${count} field${count === 1 ? " needs" : "s need"} attention before this can be saved.` });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      if (saved) {
        const updated = await adminCatalog.updateProduct(saved.id, result.payload);
        toast.success(`Saved "${updated.name_en}".`);
        setSaved(updated);
        onSaved(updated, true);
      } else {
        const created = await adminCatalog.createProduct(result.payload);
        let final = created;
        if (queued.length) {
          const images = await uploadAndAttach(created.id, queued);
          if (images) final = { ...created, images };
          setQueued([]);
        }
        if (stockEnabled) {
          for (const [i, v] of form.variants.entries()) {
            const quantity = Number((stocks[i] ?? "").trim() || 0);
            const variant = created.variants.find((x) => x.sku === v.sku.trim());
            if (quantity < 1 || !variant) continue;
            try {
              await adminInventory.receive(variant.id, { quantity, reason: "opening" });
            } catch (e) {
              reportApiError(e);
            }
          }
        }
        toast.success(`Product "${final.name_en}" created${final.status === "active" ? " and live on the storefront" : " as " + final.status}.`);
        setSaved(final);
        onSaved(final, true);
      }
    } catch (err) {
      reportApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const picked = Array.from(files);
    if (fileInput.current) fileInput.current.value = "";
    if (!saved) {
      setQueued((q) => [...q, ...picked]);
      return;
    }
    setImageBusy(true);
    const images = await uploadAndAttach(saved.id, picked);
    if (images) {
      setGallery(images);
      onSaved({ ...saved, images }, false);
    }
    setImageBusy(false);
  };

  const withGallery = async (call: () => Promise<AdminImage[]>) => {
    if (!saved) return;
    setImageBusy(true);
    try {
      const images = await call();
      setGallery(images);
      onSaved({ ...saved, images }, false);
    } catch (e) {
      reportApiError(e);
    } finally {
      setImageBusy(false);
    }
  };

  const move = (index: number, by: -1 | 1) => {
    const ids = gallery.map((i) => i.id);
    const target = index + by;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void withGallery(() => adminCatalog.reorderImages(saved!.id, ids));
  };

  const show = (name: ProductFormSection) => !section || section === name;
  const errorSections = STEPS.filter((s) => Object.keys(errors).some((field) => sectionOfError(field) === s.id));
  const elsewhere = section ? errorSections.filter((s) => s.id !== section) : [];
  const primaryButton =
    "inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold rounded-xl transition shadow-sm active:scale-95 disabled:opacity-60";
  const quietButton = "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60";

  return (
    <div>
        <form onSubmit={handleSubmit} className="space-y-4 text-xs" noValidate>
          {steps && (
            <ol className="grid grid-cols-4 gap-1.5 sm:gap-3 pb-1" data-testid="product-steps">
              {STEPS.map((s, i) => {
                const done = i < stepIndex;
                const current = i === stepIndex;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => goTo(s.id)}
                      aria-current={current ? "step" : undefined}
                      className={`w-full flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-2.5 text-center sm:text-left p-2 sm:p-2.5 rounded-xl border transition ${
                        current ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <span
                        className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black ${
                          done || current ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className={`block font-bold leading-tight text-[11px] sm:text-xs ${current ? "text-emerald-800 dark:text-emerald-300" : "text-slate-700 dark:text-slate-300"}`}>{s.label}</span>
                        <span className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400">{s.hint}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {show("general") && (
          <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Product Title (English) *</label>
              <input
                type="text"
                placeholder="e.g. Apple MacBook Air M3 15-inch"
                value={form.nameEn}
                onChange={(e) => {
                  set("nameEn", e.target.value);
                  if (!slugTouched) set("slug", slugify(e.target.value));
                }}
                className={inputClass}
              />
              <FieldError message={errors.name_en} />
            </div>
            <div>
              <label className={labelClass}>Product Title (বাংলা) *</label>
              <input type="text" placeholder="e.g. অ্যাপল ম্যাকবুক এয়ার এম৩" value={form.nameBn} onChange={(e) => set("nameBn", e.target.value)} className={inputClass} />
              <FieldError message={errors.name_bn} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>URL Slug *</label>
              <input
                type="text"
                placeholder="macbook-air-m3-15"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value);
                }}
                className={`${inputClass} font-mono`}
              />
              <FieldError message={errors.slug} />
            </div>
            <div>
              <label className={labelClass}>Category *</label>
              <select value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={inputClass}>
                <option value="">Select a category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {categoryOptionLabel(c)}
                  </option>
                ))}
              </select>
              <FieldError message={errors.category_id} />
            </div>
            <div>
              <label className={labelClass}>Brand</label>
              <select value={form.brandId} onChange={(e) => set("brandId", e.target.value)} className={inputClass}>
                <option value="">No brand</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name_en}
                  </option>
                ))}
              </select>
              <FieldError message={errors.brand_id} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Description (English)</label>
              <textarea rows={2} value={form.descriptionEn} onChange={(e) => set("descriptionEn", e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Description (বাংলা)</label>
              <textarea rows={2} value={form.descriptionBn} onChange={(e) => set("descriptionBn", e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
            <label className="flex items-center gap-2">
              <span className="font-bold text-slate-700 dark:text-slate-300">Status</span>
              <select value={form.status} onChange={(e) => set("status", e.target.value as ProductForm["status"])} className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white">
                {PRODUCT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s[0].toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} className="text-emerald-600 focus:ring-emerald-500" />
              <span className="font-bold text-slate-800 dark:text-slate-200">Featured</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.codAllowed} onChange={(e) => set("codAllowed", e.target.checked)} className="text-emerald-600 focus:ring-emerald-500" />
              <span className="font-bold text-slate-800 dark:text-slate-200">Cash on delivery allowed</span>
            </label>
          </div>

          </>
          )}

          {/* Variants */}
          {show("variants") && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700 dark:text-slate-300">Variants *</label>
              <button
                type="button"
                onClick={() => set("variants", [...form.variants, emptyVariantForm(form.variants.length === 0)])}
                className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add variant</span>
              </button>
            </div>

            {attributes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-500 dark:text-slate-400">Variants differ by:</span>
                {attributes.map((a) => {
                  const on = form.attributeIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleAttribute(a.id)}
                      className={`px-2.5 py-1 rounded-lg font-bold transition ${on ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950" : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"}`}
                    >
                      {a.name_en}
                    </button>
                  );
                })}
              </div>
            )}
            <FieldError message={errors.variants} />

            {form.variants.map((v, i) => (
              <div key={v.id ?? `new-${i}`} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5 bg-slate-50/50 dark:bg-slate-950/40">
                <div className={`grid grid-cols-2 ${stockEnabled ? "sm:grid-cols-5" : "sm:grid-cols-4"} gap-2.5`}>
                  <div className="col-span-2 sm:col-span-1">
                    <label className={labelClass}>SKU *</label>
                    <input type="text" value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value })} placeholder="MBA-M3-15-SLV" className={`${inputClass} font-mono`} />
                    <FieldError message={errors[`variants.${i}.sku`]} />
                  </div>
                  <div>
                    <label className={labelClass}>Regular (৳) *</label>
                    <input type="text" inputMode="decimal" value={v.regularPrice} onChange={(e) => setVariant(i, { regularPrice: e.target.value })} placeholder="1450" className={`${inputClass} font-mono`} />
                    <FieldError message={errors[`variants.${i}.regular_price`]} />
                  </div>
                  <div>
                    <label className={labelClass}>Selling (৳)</label>
                    <input type="text" inputMode="decimal" value={v.sellingPrice} onChange={(e) => setVariant(i, { sellingPrice: e.target.value })} placeholder="same as regular" className={`${inputClass} font-mono font-bold`} />
                    <FieldError message={errors[`variants.${i}.selling_price`]} />
                  </div>
                  <div>
                    <label className={labelClass}>Cost (৳)</label>
                    <input type="text" inputMode="decimal" value={v.purchaseCost} onChange={(e) => setVariant(i, { purchaseCost: e.target.value })} placeholder="optional" className={`${inputClass} font-mono`} />
                    <FieldError message={errors[`variants.${i}.purchase_cost`]} />
                  </div>
                  {stockEnabled && (
                    <div>
                      <label className={labelClass}>Opening stock</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={stocks[i] ?? ""}
                        onChange={(e) => {
                          setStocks((all) => Object.assign([...all], { [i]: e.target.value }));
                          clearErrors([`variants.${i}.opening_stock`]);
                        }}
                        placeholder="0"
                        className={`${inputClass} font-mono`}
                        data-testid="variant-opening-stock"
                      />
                      <FieldError message={errors[`variants.${i}.opening_stock`]} />
                    </div>
                  )}
                </div>

                {chosenAttributes.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {chosenAttributes.map((a) => (
                      <div key={a.id}>
                        <label className={labelClass}>{a.name_en}</label>
                        <select
                          value={v.options[a.id] ?? ""}
                          onChange={(e) => setVariant(i, { options: { ...v.options, [a.id]: Number(e.target.value) } })}
                          className={inputClass}
                        >
                          <option value="" disabled>
                            Choose
                          </option>
                          {a.values.map((val) => (
                            <option key={val.id} value={val.id}>
                              {val.value_en}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
                <FieldError message={errors[`variants.${i}.attribute_value_ids`]} />

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-5">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="default-variant"
                        checked={v.isDefault}
                        onChange={() => set("variants", form.variants.map((x, j) => ({ ...x, isDefault: j === i })))}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="font-bold text-slate-800 dark:text-slate-200">Default</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={v.isActive} onChange={(e) => setVariant(i, { isActive: e.target.checked })} className="text-emerald-600 focus:ring-emerald-500" />
                      <span className="font-bold text-slate-800 dark:text-slate-200">Active</span>
                    </label>
                  </div>
                  {form.variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        set("variants", form.variants.filter((_, j) => j !== i));
                        setStocks((all) => all.filter((_, j) => j !== i));
                      }}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-red-500 font-bold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          )}

          {/* Images */}
          {show("images") && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700 dark:text-slate-300">
                Images <span className="font-normal text-slate-400">(the first one is the main photo)</span>
              </label>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={imageBusy}
                className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold hover:underline disabled:opacity-50"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{imageBusy ? "Uploading..." : "Upload image"}</span>
              </button>
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => void handleFiles(e.target.files)} data-testid="product-image-input" />
            </div>

            <div className="flex flex-wrap gap-2.5">
              {gallery.map((img, i) => (
                <div key={img.id} className="relative w-24">
                  <div className="w-24 h-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.thumbnail_url ?? img.url} alt={img.alt_en ?? ""} className="w-full h-full object-cover" />
                  </div>
                  {i === 0 && <span className="absolute top-1 left-1 bg-emerald-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">Main</span>}
                  <div className="flex items-center justify-between mt-1">
                    <button type="button" disabled={imageBusy || i === 0} onClick={() => move(i, -1)} aria-label="Move earlier" className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30">
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" disabled={imageBusy} onClick={() => void withGallery(() => adminCatalog.deleteImage(saved!.id, img.id))} aria-label="Delete image" className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" disabled={imageBusy || i === gallery.length - 1} onClick={() => move(i, 1)} aria-label="Move later" className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {queued.map((file, i) => (
                <div key={`${file.name}-${i}`} className="relative w-24">
                  <div className="w-24 h-24 rounded-xl overflow-hidden border border-dashed border-emerald-400 bg-slate-100 dark:bg-slate-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={queuedPreviews[i]} alt={file.name} className="w-full h-full object-cover" />
                  </div>
                  <button type="button" onClick={() => setQueued((q) => q.filter((_, j) => j !== i))} aria-label="Remove queued image" className="absolute top-1 right-1 bg-white/90 dark:bg-slate-900/90 rounded-full p-0.5 text-slate-500 hover:text-red-500">
                    <X className="w-3 h-3" />
                  </button>
                  <p className="text-[10px] text-slate-400 mt-1 truncate">Uploads on save</p>
                </div>
              ))}
              {gallery.length === 0 && queued.length === 0 && <p className="text-slate-400">No images yet. JPEG, PNG or WebP, up to 5 MB.</p>}
            </div>
          </div>

          )}

          {/* SEO */}
          {show("seo") && (
            <div className="space-y-2">
              {!section && <p className="font-bold text-slate-700 dark:text-slate-300">SEO</p>}
              <ProductSeoFields
                values={{ metaTitleEn: form.metaTitleEn, metaTitleBn: form.metaTitleBn, metaDescriptionEn: form.metaDescriptionEn, metaDescriptionBn: form.metaDescriptionBn }}
                onChange={(key, value) => set(key, value)}
                errors={errors}
                product={{ nameEn: form.nameEn, nameBn: form.nameBn, descriptionEn: form.descriptionEn, descriptionBn: form.descriptionBn }}
                slug={form.slug}
              />
            </div>
          )}

          {elsewhere.length > 0 && (
            <div role="alert" className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="font-bold">Some fields need attention in:</span>
              {elsewhere.map((s) => (
                <button key={s.id} type="button" onClick={() => onSectionChange?.(s.id)} className="underline font-bold">
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={onClose} className="px-2 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold">
              Cancel
            </button>
            {steps ? (
              <div className="flex flex-wrap items-center justify-end gap-2">
                {stepIndex > 0 && (
                  <button type="button" onClick={() => goTo(STEPS[stepIndex - 1].id)} disabled={saving} className={quietButton}>
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                )}
                {stepIndex < STEPS.length - 1 ? (
                  <>
                    {stepIndex > 0 && (
                      <button type="button" onClick={() => void save()} disabled={saving} className={quietButton}>
                        {saving ? "Saving..." : "Create Product"}
                      </button>
                    )}
                    <button type="submit" disabled={saving} className={primaryButton} data-testid="product-next">
                      Next <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <button type="submit" disabled={saving} className={primaryButton}>
                    {saving ? "Saving..." : "Create Product"}
                  </button>
                )}
              </div>
            ) : (
              <button type="submit" disabled={saving} className={primaryButton}>
                {saving ? "Saving..." : saved ? "Save Changes" : "Create Product"}
              </button>
            )}
          </div>
        </form>
    </div>
  );
}
