"use client";

import { copyText } from "@/lib/clipboard";
import React, { useEffect, useRef, useState } from "react";
import {
  Plus,
  CheckCircle2,
  XCircle,
  Trash2,
  Copy,
  CopyPlus,
  Pencil,
  X,
  Check,
  Layers,
  Download,
} from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Drawer } from "@/components/admin/Drawer";
import { useAdminLanguage } from "@/components/admin/i18n";
import { ErrorState } from "@/components/common/ErrorState";
import { Pager, usePagedList } from "@/components/admin/ui";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  COUPON_STATUSES,
  COUPON_TYPES,
  adminCatalog,
  adminCoupons,
  bpsToPercentText,
  categoryOptionLabel,
  checkBulkGenerate,
  couponFieldErrors,
  couponFormToPayload,
  couponStatusLabel,
  couponToForm,
  couponTypeLabel,
  csvBlob,
  emptyCouponForm,
  formatMoney,
  generatedCouponsCsv,
  saveBlob,
  type AdminCategory,
  type AdminCoupon,
  type AdminProduct,
  type CouponForm,
  type CouponRedemption,
  type CouponStatus,
  type CouponType,
} from "@/lib/api";

const PER_PAGE = 20;
const SEARCH_DEBOUNCE_MS = 300;

const inputClass =
  "w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 disabled:opacity-50";
const labelClass = "block text-slate-700 dark:text-slate-300 font-bold mb-1";

const STATUS_STYLE: Record<CouponStatus, string> = {
  active: "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
  inactive: "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700",
  scheduled: "bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-500/30",
  expired: "bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
  exhausted: "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
};

const formatDate = (iso: string | null): string =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "No limit";

function valueText(c: AdminCoupon): string {
  if (c.type === "fixed" && c.value) return `${formatMoney(c.value)} off`;
  if (c.type === "percentage" && c.value_bps !== null) {
    return `${bpsToPercentText(c.value_bps)}% off${c.max_discount_amount ? ` (max ${formatMoney(c.max_discount_amount)})` : ""}`;
  }
  return "Delivery waived";
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1" role="alert">
      {message}
    </p>
  ) : null;
}

type FormDialog = { mode: "create" } | { mode: "edit"; coupon: AdminCoupon } | { mode: "bulk" } | null;

export default function AdminCouponsPage() {
  const { can } = useStaff();
  const toast = useToast();
  const canManage = can("coupons.manage");
  const canView = can("coupons.view");
  const bn = useAdminLanguage() === "bn";

  const list = usePagedList(
    (page, signal, { sort, filters }) =>
      adminCoupons.list({
        q: filters.q,
        type: filters.type as CouponType | "",
        status: filters.status as CouponStatus | "",
        isPublic: filters.public as "" | "1" | "0",
        sort,
        page,
        perPage: PER_PAGE,
      }),
    "",
    canView,
    { initialSort: "" },
  );
  const coupons = list.items;
  const meta = list.meta;
  const loading = list.loading;

  const [dialog, setDialog] = useState<FormDialog>(null);
  const [deleting, setDeleting] = useState<AdminCoupon | null>(null);
  const [viewing, setViewing] = useState<AdminCoupon | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);

  const flash = (message: string) => {
    setFlashMessage(message);
    setTimeout(() => setFlashMessage(null), 2500);
  };

  const reload = list.reload;

  const handleCopy = (code: string) => {
    copyText(code).catch(() => {});
    flash(`Copied "${code}"`);
  };

  const handleDuplicate = async (coupon: AdminCoupon) => {
    setBusyId(coupon.id);
    try {
      const copy = await adminCoupons.duplicate(coupon.id);
      flash(`Copied ${coupon.code} as ${copy.code} (switched off). Edit it and switch it on.`);
      reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusyId(null);
    }
  };

  // No optimistic update: the row changes when the API has answered.
  const handleToggle = async (coupon: AdminCoupon) => {
    setBusyId(coupon.id);
    try {
      const updated = coupon.is_active ? await adminCoupons.deactivate(coupon.id) : await adminCoupons.activate(coupon.id);
      list.setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      flash(`${updated.code} is now ${updated.is_active ? "switched on" : "switched off"}.`);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusyId(null);
    }
  };

  const filtersActive = Object.values(list.filters).some(Boolean);

  const columns: Column<AdminCoupon>[] = [
    {
      key: "coupon",
      header: { en: "Coupon", bn: "কুপন" },
      sortKey: "code",
      cell: (coupon) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-500/20">{coupon.code}</span>
            <button onClick={() => handleCopy(coupon.code)} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded" title="Copy code" aria-label={`Copy ${coupon.code}`}>
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{coupon.name_en}</p>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
            {coupon.is_public ? "Public" : "Private"}
            {coupon.first_order_only && " · First order only"}
            {(coupon.product_ids.length > 0 || coupon.category_ids.length > 0) && ` · Scoped (${coupon.product_ids.length} products, ${coupon.category_ids.length} categories)`}
          </p>
        </div>
      ),
    },
    { key: "type", header: { en: "Type", bn: "ধরন" }, cell: (coupon) => <span className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-300 px-2.5 py-1 rounded text-[11px] font-bold">{couponTypeLabel(coupon.type)}</span> },
    { key: "discount", header: { en: "Discount", bn: "ছাড়" }, cell: (coupon) => <span className="font-mono font-bold text-slate-900 dark:text-white">{valueText(coupon)}</span> },
    { key: "min", header: { en: "Min. order", bn: "ন্যূনতম অর্ডার" }, cell: (coupon) => <span className="font-mono text-slate-900 dark:text-white">{formatMoney(coupon.min_order_amount)}</span> },
    {
      key: "used",
      header: { en: "Used", bn: "ব্যবহার" },
      sortKey: "used_count",
      cell: (coupon) => (
        <span className="font-mono text-slate-900 dark:text-white" data-testid={`coupon-used-${coupon.code}`}>
          {coupon.used_count}
          <span className="text-slate-400"> / {coupon.usage_limit ?? "∞"}</span>
          {coupon.usage_limit_per_customer !== null && <p className="text-[10px] text-slate-400 font-sans">{coupon.usage_limit_per_customer} per customer</p>}
        </span>
      ),
    },
    {
      key: "redeemed",
      header: { en: "Redeemed", bn: "রিডিম" },
      align: "right",
      cell: (coupon) => (
        <button type="button" onClick={(e) => { e.stopPropagation(); setViewing(coupon); }} className="font-mono font-bold text-emerald-700 dark:text-emerald-400 hover:underline" title="Show redemptions" data-testid={`coupon-redeemed-${coupon.code}`}>
          {coupon.redeemed_count}
        </button>
      ),
    },
    {
      key: "discount-given",
      header: { en: "Discount given", bn: "দেওয়া ছাড়" },
      align: "right",
      cell: (coupon) => <span className="font-mono text-slate-900 dark:text-white" data-testid={`coupon-discount-${coupon.code}`}>{formatMoney(coupon.total_discount)}</span>,
    },
    {
      key: "window",
      header: { en: "Window", bn: "সময়" },
      sortKey: "starts_at",
      cell: (coupon) => (
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          <div>From {formatDate(coupon.starts_at)}</div>
          <div>To {formatDate(coupon.ends_at)}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: { en: "Status", bn: "অবস্থা" },
      cell: (coupon) => (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${STATUS_STYLE[coupon.status]}`} data-testid={`coupon-status-${coupon.code}`}>
          {coupon.status === "active" ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
          {couponStatusLabel(coupon.status)}
        </span>
      ),
    },
    {
      key: "actions",
      header: { en: "Actions", bn: "অ্যাকশন" },
      align: "right",
      cell: (coupon) =>
        canManage ? (
          <div className="inline-flex items-center gap-1 whitespace-nowrap">
            <button onClick={() => void handleToggle(coupon)} disabled={busyId === coupon.id} className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" data-testid={`coupon-toggle-${coupon.code}`}>
              {coupon.is_active ? "Deactivate" : "Activate"}
            </button>
            <button onClick={() => void handleDuplicate(coupon)} disabled={busyId === coupon.id} className="p-1.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50" title="Duplicate coupon" aria-label={`Duplicate ${coupon.code}`} data-testid={`coupon-duplicate-${coupon.code}`}>
              <CopyPlus className="w-4 h-4" />
            </button>
            <button onClick={() => setDialog({ mode: "edit", coupon })} className="p-1.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition" title="Edit coupon" aria-label={`Edit ${coupon.code}`}>
              <Pencil className="w-4 h-4" />
            </button>
            <button onClick={() => setDeleting(coupon)} className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition" title="Delete coupon" aria-label={`Delete ${coupon.code}`} data-testid={`coupon-delete-${coupon.code}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : null,
    },
  ];


  if (!canView) {
    return <p className="text-sm text-slate-500 dark:text-slate-400 max-w-7xl mx-auto">You do not have permission to view coupons.</p>;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">{bn ? "প্রমোশন ও মার্কেটিং" : "Promotions & Marketing"}</span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">{bn ? "ডিসকাউন্ট ক্যাম্পেইন ও কুপন" : "Discount Campaigns & Coupons"}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "কুপন কোড, ন্যূনতম খরচ, ব্যবহারের সীমা, পরিসর ও সময়সূচি। প্রতিটি নিয়ম সার্ভার প্রয়োগ করে।" : "Coupon codes, minimum spend, usage limits, scope and schedule. The server applies every rule."}</p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setDialog({ mode: "bulk" })}
            data-testid="coupon-bulk"
            className="inline-flex items-center gap-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-xs px-4 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Layers className="w-4 h-4" />
            <span>{bn ? "একসাথে কোড বানান" : "Bulk generate"}</span>
          </button>
          <button
            onClick={() => setDialog({ mode: "create" })}
            data-testid="coupon-create"
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>{bn ? "কুপন তৈরি" : "Create Coupon"}</span>
          </button>
          </div>
        )}
      </div>

      {flashMessage && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{flashMessage}</span>
        </div>
      )}

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: "Search code or name..." }}
        selects={[
          { key: "type", label: "Type", allLabel: "All types", options: COUPON_TYPES.map((t) => ({ value: t, label: couponTypeLabel(t) })) },
          { key: "status", label: "Status", allLabel: "All statuses", options: COUPON_STATUSES.map((st) => ({ value: st, label: couponStatusLabel(st) })) },
          { key: "public", label: "Visibility", allLabel: "Public and private", options: [{ value: "1", label: "Public (on offers page)" }, { value: "0", label: "Private (code only)" }] },
        ]}
        extra={meta ? <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{meta.total} coupon{meta.total === 1 ? "" : "s"}</span> : undefined}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
      <div data-testid="coupon-table">
        <DataTable
          columns={columns}
          rows={coupons}
          rowKey={(c) => c.id}
          loading={loading}
          sort={list.sort}
          onSortChange={list.setSort}
          meta={meta}
          onPage={list.setPage}
          rowProps={(c) => ({ "data-testid": `coupon-row-${c.code}` })}
          caption={{ en: "Coupons", bn: "কুপন" }}
          emptyTitle={filtersActive ? "No coupon matches these filters." : "No coupons yet."}
        />
      </div>
      )}

      {viewing && <RedemptionsDrawer coupon={viewing} onClose={() => setViewing(null)} />}

      {dialog?.mode === "bulk" && (
        <BulkGenerateDialog
          onClose={() => setDialog(null)}
          onGenerated={(created, prefix) => {
            flash(`${created.length} coupons generated (${prefix}-...). They are switched ${created[0]?.is_active ? "on" : "off"}.`);
            reload();
          }}
        />
      )}

      {dialog && dialog.mode !== "bulk" && (
        <CouponFormDialog
          dialog={dialog}
          onClose={() => setDialog(null)}
          onSaved={(saved, created) => {
            setDialog(null);
            flash(created ? `Coupon ${saved.code} created.` : `Coupon ${saved.code} saved.`);
            reload();
          }}
        />
      )}

      {deleting && (
        <DeleteDialog
          coupon={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            flash(`Coupon ${deleting.code} deleted.`);
            setDeleting(null);
            reload();
          }}
          onDeactivate={async () => {
            const target = deleting;
            setDeleting(null);
            await handleToggle(target);
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Delete confirmation (only a never-used coupon can be deleted)
// ---------------------------------------------------------------------------

function DeleteDialog({
  coupon,
  onClose,
  onDeleted,
  onDeactivate,
}: {
  coupon: AdminCoupon;
  onClose: () => void;
  onDeleted: () => void;
  onDeactivate: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [inUse, setInUse] = useState(coupon.used_count > 0);

  const confirm = async () => {
    setSaving(true);
    try {
      await adminCoupons.remove(coupon.id);
      onDeleted();
    } catch (e) {
      if (e instanceof ApiError && e.code === "COUPON_IN_USE") setInUse(true);
      else toast.error(e);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
        <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Delete {coupon.code}?</h3>
        {inUse ? (
          <p className="text-slate-600 dark:text-slate-300" data-testid="coupon-in-use">
            This coupon has been used on an order, so it cannot be deleted (its history must stay). Deactivate it instead: shoppers can no longer use it, and past orders keep their discount.
          </p>
        ) : (
          <p className="text-slate-600 dark:text-slate-300">This coupon has never been used. Deleting it is permanent and frees the code.</p>
        )}
        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold">
            Cancel
          </button>
          {inUse ? (
            coupon.is_active && (
              <button type="button" onClick={onDeactivate} className="px-5 py-2.5 bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 font-bold rounded-xl">
                Deactivate instead
              </button>
            )
          ) : (
            <button type="button" onClick={() => void confirm()} disabled={saving} data-testid="coupon-delete-confirm" className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl disabled:opacity-60">
              {saving ? "Deleting..." : "Delete coupon"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Create / edit
// ---------------------------------------------------------------------------

function CouponFormDialog({
  dialog,
  onClose,
  onSaved,
}: {
  dialog: Exclude<NonNullable<FormDialog>, { mode: "bulk" }>;
  onClose: () => void;
  onSaved: (saved: AdminCoupon, created: boolean) => void;
}) {
  const toast = useToast();
  const editing = dialog.mode === "edit" ? dialog.coupon : null;
  const [form, setForm] = useState<CouponForm>(() => (editing ? couponToForm(editing) : emptyCouponForm()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  // Scope pickers: categories from the admin list, products by search. Names are kept for the chips.
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [productNames, setProductNames] = useState<Record<number, string>>({});
  const [productSearch, setProductSearch] = useState("");
  const [productResults, setProductResults] = useState<AdminProduct[]>([]);
  const searchSeq = useRef(0);

  useEffect(() => {
    adminCatalog.categories().then(setCategories).catch((e) => toast.error(e));
    if (editing && editing.product_ids.length) {
      Promise.allSettled(editing.product_ids.map((id) => adminCatalog.product(id))).then((results) => {
        const names: Record<number, string> = {};
        results.forEach((r, i) => {
          names[editing.product_ids[i]] = r.status === "fulfilled" ? r.value.name_en : `Product #${editing.product_ids[i]}`;
        });
        setProductNames((prev) => ({ ...names, ...prev }));
      });
    }
    // run once per dialog
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = productSearch.trim();
    if (q.length < 2) {
      setProductResults([]);
      return;
    }
    const seq = ++searchSeq.current;
    const t = setTimeout(() => {
      adminCatalog
        .products({ q, perPage: 8 })
        .then((r) => seq === searchSeq.current && setProductResults(r.items))
        .catch(() => seq === searchSeq.current && setProductResults([]));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [productSearch]);

  const toggleCategory = (id: number) =>
    set("categoryIds", form.categoryIds.includes(id) ? form.categoryIds.filter((c) => c !== id) : [...form.categoryIds, id]);

  const addProduct = (p: AdminProduct) => {
    setProductNames((prev) => ({ ...prev, [p.id]: p.name_en }));
    if (!form.productIds.includes(p.id)) set("productIds", [...form.productIds, p.id]);
    setProductSearch("");
    setProductResults([]);
  };

  const usedCount = editing?.used_count ?? 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const built = couponFormToPayload(form, editing ?? undefined);
    if (!built.ok) {
      setErrors(built.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const saved = editing ? await adminCoupons.update(editing.id, built.payload) : await adminCoupons.create(built.payload);
      onSaved(saved, !editing);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") {
        setErrors(couponFieldErrors(err.errors));
      } else if (err instanceof ApiError && err.code === "COUPON_IN_USE") {
        setErrors({ code: "This coupon has been used on an order, so its code cannot change." });
      } else {
        toast.error(err);
      }
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-4 my-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{editing ? `Edit ${editing.code}` : "Create coupon"}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Amounts are in taka. The server converts, checks and applies every rule.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 text-xs" noValidate data-testid="coupon-form">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="cp-code">Code *</label>
              <input id="cp-code" value={form.code} onChange={(e) => set("code", e.target.value)} placeholder="e.g. EID10" disabled={usedCount > 0} className={`${inputClass} font-mono uppercase`} />
              {usedCount > 0 && <p className="text-[11px] text-slate-400 mt-1">Used on {usedCount} order{usedCount === 1 ? "" : "s"}: the code is locked.</p>}
              <FieldError message={errors.code} />
            </div>
            <div>
              <label className={labelClass} htmlFor="cp-type">Type *</label>
              <select id="cp-type" value={form.type} onChange={(e) => set("type", e.target.value as CouponType)} className={inputClass}>
                {COUPON_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {couponTypeLabel(t)}
                  </option>
                ))}
              </select>
              <FieldError message={errors.type} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="cp-name-en">Name (English) *</label>
              <input id="cp-name-en" value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} className={inputClass} />
              <FieldError message={errors.name_en} />
            </div>
            <div>
              <label className={labelClass} htmlFor="cp-name-bn">Name (বাংলা) *</label>
              <input id="cp-name-bn" value={form.nameBn} onChange={(e) => set("nameBn", e.target.value)} className={inputClass} />
              <FieldError message={errors.name_bn} />
            </div>
            <div>
              <label className={labelClass} htmlFor="cp-desc-en">Description (English)</label>
              <input id="cp-desc-en" value={form.descriptionEn} onChange={(e) => set("descriptionEn", e.target.value)} className={inputClass} />
              <FieldError message={errors.description_en} />
            </div>
            <div>
              <label className={labelClass} htmlFor="cp-desc-bn">Description (বাংলা)</label>
              <input id="cp-desc-bn" value={form.descriptionBn} onChange={(e) => set("descriptionBn", e.target.value)} className={inputClass} />
              <FieldError message={errors.description_bn} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {form.type === "fixed" && (
              <div>
                <label className={labelClass} htmlFor="cp-value">Discount amount (৳) *</label>
                <input id="cp-value" inputMode="decimal" value={form.valueTaka} onChange={(e) => set("valueTaka", e.target.value)} placeholder="200" className={`${inputClass} font-mono`} />
                <FieldError message={errors.value} />
              </div>
            )}
            {form.type === "percentage" && (
              <>
                <div>
                  <label className={labelClass} htmlFor="cp-percent">Percentage (%) *</label>
                  <input id="cp-percent" inputMode="decimal" value={form.percent} onChange={(e) => set("percent", e.target.value)} placeholder="10" className={`${inputClass} font-mono`} />
                  <FieldError message={errors.value_bps} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="cp-max">Max discount (৳)</label>
                  <input id="cp-max" inputMode="decimal" value={form.maxDiscountTaka} onChange={(e) => set("maxDiscountTaka", e.target.value)} placeholder="No cap" className={`${inputClass} font-mono`} />
                  <FieldError message={errors.max_discount_amount} />
                </div>
              </>
            )}
            <div>
              <label className={labelClass} htmlFor="cp-min">Minimum order (৳)</label>
              <input id="cp-min" inputMode="decimal" value={form.minOrderTaka} onChange={(e) => set("minOrderTaka", e.target.value)} className={`${inputClass} font-mono`} />
              <FieldError message={errors.min_order_amount} />
            </div>
          </div>
          {form.type === "free_delivery" && <p className="text-[11px] text-slate-500 dark:text-slate-400">A free-delivery coupon has no item discount: checkout waives the delivery charge.</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="cp-limit">Total uses</label>
              <input id="cp-limit" inputMode="numeric" value={form.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} placeholder="Unlimited" className={`${inputClass} font-mono`} />
              <FieldError message={errors.usage_limit} />
            </div>
            <div>
              <label className={labelClass} htmlFor="cp-limit-each">Uses per customer</label>
              <input id="cp-limit-each" inputMode="numeric" value={form.usageLimitPerCustomer} onChange={(e) => set("usageLimitPerCustomer", e.target.value)} placeholder="Unlimited" className={`${inputClass} font-mono`} />
              <FieldError message={errors.usage_limit_per_customer} />
            </div>
            <div>
              <label className={labelClass} htmlFor="cp-start">Starts</label>
              <input id="cp-start" type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={`${inputClass} font-mono`} />
              <FieldError message={errors.starts_at} />
            </div>
            <div>
              <label className={labelClass} htmlFor="cp-end">Ends</label>
              <input id="cp-end" type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} className={`${inputClass} font-mono`} />
              <FieldError message={errors.ends_at} />
            </div>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {([
              ["firstOrderOnly", "First order only"],
              ["isPublic", "Show on the offers page"],
              ["isActive", "Switched on"],
            ] as const).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} className="accent-emerald-600" />
                {label}
              </label>
            ))}
          </div>

          {/* Scope */}
          <fieldset className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-3">
            <legend className="px-1 font-bold text-slate-700 dark:text-slate-300">Scope (leave empty for the whole cart)</legend>
            <div>
              <p className="font-semibold text-slate-600 dark:text-slate-400 mb-1">Categories (their sub-categories count too)</p>
              <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                {categories.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <input type="checkbox" checked={form.categoryIds.includes(c.id)} onChange={() => toggleCategory(c.id)} className="accent-emerald-600" />
                    <span className="truncate">{categoryOptionLabel(c)}</span>
                  </label>
                ))}
              </div>
              <FieldError message={errors.category_ids} />
            </div>
            <div>
              <p className="font-semibold text-slate-600 dark:text-slate-400 mb-1">Products</p>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {form.productIds.map((id) => (
                  <span key={id} className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full pl-2.5 pr-1 py-0.5">
                    {productNames[id] ?? `#${id}`}
                    <button type="button" onClick={() => set("productIds", form.productIds.filter((p) => p !== id))} aria-label={`Remove product ${id}`} className="p-0.5 text-slate-400 hover:text-red-500">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search products to add (2+ letters)" aria-label="Search products" className={inputClass} />
              {productResults.length > 0 && (
                <ul className="mt-1 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
                  {productResults.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => addProduct(p)} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200">
                        {p.name_en}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <FieldError message={errors.product_ids} />
            </div>
          </fieldset>

          <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={onClose} className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="coupon-save"
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold rounded-xl transition shadow-sm active:scale-95 disabled:opacity-60"
            >
              {saving ? "Saving..." : editing ? "Save changes" : "Create coupon"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Redemptions of one coupon
// ---------------------------------------------------------------------------

function RedemptionsDrawer({ coupon, onClose }: { coupon: AdminCoupon; onClose: () => void }) {
  const [state, setState] = useState<"" | "active" | "released">("");
  const list = usePagedList((page, signal, { sort }) => adminCoupons.redemptions(coupon.id, { state, sort, page, perPage: 20 }), state, true, { initialSort: "-created_at" });
  const sortLabel = list.sort === "discount_amount" ? "Smallest discount first" : list.sort === "-discount_amount" ? "Biggest discount first" : list.sort === "created_at" ? "Oldest first" : "Newest first";
  const nextSort = () => list.setSort(list.sort === "-created_at" ? "-discount_amount" : list.sort === "-discount_amount" ? "created_at" : "-created_at");

  return (
    <Drawer open title={`Redemptions of ${coupon.code}`} subtitle={`${coupon.redeemed_count} in use · ${formatMoney(coupon.total_discount)} given`} onClose={onClose} width="max-w-2xl">
      <div className="space-y-3" data-testid="redemptions">
        <div className="flex flex-wrap items-center gap-2">
          {([["", "All"], ["active", "Active"], ["released", "Given back"]] as const).map(([value, label]) => (
            <button key={value} type="button" onClick={() => setState(value)} aria-pressed={state === value} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${state === value ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
              {label}
            </button>
          ))}
          <button type="button" onClick={nextSort} className="ml-auto text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
            Sort: {sortLabel}
          </button>
        </div>
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.reload} />
        ) : list.loading && list.items.length === 0 ? (
          <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />
        ) : list.items.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400 py-6 text-center">This coupon has not been used{state ? " in this state" : ""}.</p>
        ) : (
          <div className={`border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden ${list.loading ? "opacity-60" : ""}`}>
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2">Order</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2 text-right">Discount</th>
                  <th className="px-3 py-2 text-right">Delivery</th>
                  <th className="px-3 py-2">State</th>
                  <th className="px-3 py-2">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {list.items.map((r: CouponRedemption) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-mono font-bold">{r.order_id ? <a href={`/admin/orders/${r.order_id}`} className="hover:text-emerald-600">#{r.order_number}</a> : r.order_number ? `#${r.order_number}` : "-"}</td>
                    <td className="px-3 py-2 font-mono">{r.customer_phone ?? "-"}</td>
                    <td className="px-3 py-2 font-mono text-right">{formatMoney(r.discount_amount)}</td>
                    <td className="px-3 py-2 font-mono text-right">{formatMoney(r.delivery_discount)}</td>
                    <td className="px-3 py-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${r.state === "active" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"}`}>{r.state === "active" ? "Active" : "Given back"}</span>
                    </td>
                    <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{formatDate(r.redeemed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager meta={list.meta} loading={list.loading} onPage={list.setPage} />
          </div>
        )}
      </div>
    </Drawer>
  );
}

// ---------------------------------------------------------------------------
// Bulk generate: one set of terms, many unique codes
// ---------------------------------------------------------------------------

function BulkGenerateDialog({ onClose, onGenerated }: { onClose: () => void; onGenerated: (created: AdminCoupon[], prefix: string) => void }) {
  const toast = useToast();
  const [form, setForm] = useState<CouponForm>(() => ({ ...emptyCouponForm(), usageLimit: "1", isPublic: false }));
  const [prefix, setPrefix] = useState("");
  const [count, setCount] = useState("10");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<AdminCoupon[] | null>(null);
  const set = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = checkBulkGenerate(prefix, count);
    // the form check wants a code; the server makes the codes, so a placeholder stands in and is dropped
    const built = couponFormToPayload({ ...form, code: "BULKCODE" });
    const nextErrors: Record<string, string> = { ...check.errors, ...(built.ok ? {} : built.errors) };
    delete nextErrors.code;
    if (Object.keys(nextErrors).length > 0 || !built.ok) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    const { code: _code, ...terms } = built.payload;
    setSaving(true);
    try {
      const made = await adminCoupons.bulkGenerate({ ...terms, prefix: check.prefix, count: check.count });
      setCreated(made);
      onGenerated(made, check.prefix);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") setErrors(couponFieldErrors(err.errors));
      else toast.error(err);
    } finally {
      setSaving(false);
    }
  };

  const download = () => created && saveBlob(csvBlob(generatedCouponsCsv(created)), `coupons-${prefix.trim().toUpperCase()}.csv`);

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-label="Bulk generate coupons">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-4 my-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Bulk generate coupons</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">One set of terms, many unique codes like PREFIX-K7M2QX9A. Up to 500 at a time.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {created ? (
          <div className="space-y-3 text-xs" data-testid="bulk-generated">
            <p className="font-bold text-emerald-700 dark:text-emerald-400">{created.length} codes created.</p>
            <ul className="max-h-48 overflow-y-auto grid grid-cols-2 gap-1 font-mono">
              {created.map((c) => <li key={c.id}>{c.code}</li>)}
            </ul>
            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={download} className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl font-bold" data-testid="bulk-download">
                <Download className="w-4 h-4" /> Download CSV
              </button>
              <button type="button" onClick={onClose} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl">Done</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 text-xs" noValidate data-testid="bulk-form">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass} htmlFor="bg-prefix">Prefix *</label>
                <input id="bg-prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="EID" className={`${inputClass} font-mono uppercase`} />
                <FieldError message={errors.prefix} />
              </div>
              <div>
                <label className={labelClass} htmlFor="bg-count">How many (1 to 500) *</label>
                <input id="bg-count" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} className={`${inputClass} font-mono`} />
                <FieldError message={errors.count} />
              </div>
              <div>
                <label className={labelClass} htmlFor="bg-type">Type *</label>
                <select id="bg-type" value={form.type} onChange={(e) => set("type", e.target.value as CouponType)} className={inputClass}>
                  {COUPON_TYPES.map((t) => <option key={t} value={t}>{couponTypeLabel(t)}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="bg-name-en">Name (English) *</label>
                <input id="bg-name-en" value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} className={inputClass} />
                <FieldError message={errors.name_en} />
              </div>
              <div>
                <label className={labelClass} htmlFor="bg-name-bn">Name (বাংলা) *</label>
                <input id="bg-name-bn" value={form.nameBn} onChange={(e) => set("nameBn", e.target.value)} className={inputClass} />
                <FieldError message={errors.name_bn} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {form.type === "fixed" && (
                <div>
                  <label className={labelClass} htmlFor="bg-value">Discount amount (৳) *</label>
                  <input id="bg-value" inputMode="decimal" value={form.valueTaka} onChange={(e) => set("valueTaka", e.target.value)} className={`${inputClass} font-mono`} />
                  <FieldError message={errors.value} />
                </div>
              )}
              {form.type === "percentage" && (
                <>
                  <div>
                    <label className={labelClass} htmlFor="bg-percent">Percentage (%) *</label>
                    <input id="bg-percent" inputMode="decimal" value={form.percent} onChange={(e) => set("percent", e.target.value)} className={`${inputClass} font-mono`} />
                    <FieldError message={errors.value_bps} />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="bg-max">Max discount (৳)</label>
                    <input id="bg-max" inputMode="decimal" value={form.maxDiscountTaka} onChange={(e) => set("maxDiscountTaka", e.target.value)} placeholder="No cap" className={`${inputClass} font-mono`} />
                    <FieldError message={errors.max_discount_amount} />
                  </div>
                </>
              )}
              <div>
                <label className={labelClass} htmlFor="bg-min">Minimum order (৳)</label>
                <input id="bg-min" inputMode="decimal" value={form.minOrderTaka} onChange={(e) => set("minOrderTaka", e.target.value)} className={`${inputClass} font-mono`} />
                <FieldError message={errors.min_order_amount} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="bg-limit">Uses per code</label>
                <input id="bg-limit" inputMode="numeric" value={form.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} placeholder="Unlimited" className={`${inputClass} font-mono`} />
                <FieldError message={errors.usage_limit} />
              </div>
              <div>
                <label className={labelClass} htmlFor="bg-each">Uses per customer</label>
                <input id="bg-each" inputMode="numeric" value={form.usageLimitPerCustomer} onChange={(e) => set("usageLimitPerCustomer", e.target.value)} placeholder="Unlimited" className={`${inputClass} font-mono`} />
                <FieldError message={errors.usage_limit_per_customer} />
              </div>
              <div>
                <label className={labelClass} htmlFor="bg-start">Starts</label>
                <input id="bg-start" type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={`${inputClass} font-mono`} />
                <FieldError message={errors.starts_at} />
              </div>
              <div>
                <label className={labelClass} htmlFor="bg-end">Ends</label>
                <input id="bg-end" type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} className={`${inputClass} font-mono`} />
                <FieldError message={errors.ends_at} />
              </div>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {([["firstOrderOnly", "First order only"], ["isPublic", "Show on the offers page"], ["isActive", "Switched on"]] as const).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
                  <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} className="accent-emerald-600" />
                  {label}
                </label>
              ))}
            </div>
            <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={onClose} className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold">Cancel</button>
              <button type="submit" disabled={saving} data-testid="bulk-submit" className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold rounded-xl disabled:opacity-60">
                {saving ? "Generating..." : "Generate codes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
