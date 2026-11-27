"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Tag,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Trash2,
  Copy,
  Pencil,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
} from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  COUPON_STATUSES,
  COUPON_TYPES,
  adminCatalog,
  adminCoupons,
  bpsToPercentText,
  categoryOptionLabel,
  couponFieldErrors,
  couponFormToPayload,
  couponStatusLabel,
  couponToForm,
  couponTypeLabel,
  emptyCouponForm,
  formatMoney,
  type AdminCategory,
  type AdminCoupon,
  type AdminProduct,
  type CouponForm,
  type CouponStatus,
  type CouponType,
  type PaginationMeta,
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

type FormDialog = { mode: "create" } | { mode: "edit"; coupon: AdminCoupon } | null;

export default function AdminCouponsPage() {
  const { can } = useStaff();
  const toast = useToast();
  const canManage = can("coupons.manage");

  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<CouponType | "">("");
  const [statusFilter, setStatusFilter] = useState<CouponStatus | "">("");
  const [publicFilter, setPublicFilter] = useState<"" | "1" | "0">("");
  const [page, setPage] = useState(1);

  const [dialog, setDialog] = useState<FormDialog>(null);
  const [deleting, setDeleting] = useState<AdminCoupon | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);

  const flash = (message: string) => {
    setFlashMessage(message);
    setTimeout(() => setFlashMessage(null), 2500);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (!can("coupons.view")) return;
    let cancelled = false;
    setLoading(true);
    adminCoupons
      .list({ q: search, type: typeFilter, status: statusFilter, isPublic: publicFilter, page, perPage: PER_PAGE })
      .then((result) => {
        if (cancelled) return;
        setCoupons(result.items);
        setMeta(result.meta);
      })
      .catch((e) => !cancelled && toast.error(e))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // toast and can are stable enough; the list reloads on filters, page and explicit reloads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, typeFilter, statusFilter, publicFilter, page, reloadKey]);

  const reload = () => setReloadKey((n) => n + 1);

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    flash(`Copied "${code}"`);
  };

  // No optimistic update: the row changes when the API has answered.
  const handleToggle = async (coupon: AdminCoupon) => {
    setBusyId(coupon.id);
    try {
      const updated = coupon.is_active ? await adminCoupons.deactivate(coupon.id) : await adminCoupons.activate(coupon.id);
      setCoupons((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      flash(`${updated.code} is now ${updated.is_active ? "switched on" : "switched off"}.`);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusyId(null);
    }
  };

  const filtersActive = Boolean(search || typeFilter || statusFilter || publicFilter);

  if (!can("coupons.view")) {
    return <p className="text-sm text-slate-500 dark:text-slate-400 max-w-7xl mx-auto">You do not have permission to view coupons.</p>;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Promotions & Marketing</span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">Discount Campaigns & Coupons</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Coupon codes, minimum spend, usage limits, scope and schedule. The server applies every rule.</p>
        </div>

        {canManage && (
          <button
            onClick={() => setDialog({ mode: "create" })}
            data-testid="coupon-create"
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Create Coupon</span>
          </button>
        )}
      </div>

      {flashMessage && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{flashMessage}</span>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col lg:flex-row lg:items-center gap-3 shadow-subtle transition-colors">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search code or name..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search coupons"
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as CouponType | "");
            setPage(1);
          }}
          aria-label="Filter by type"
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white"
        >
          <option value="">All types</option>
          {COUPON_TYPES.map((t) => (
            <option key={t} value={t}>
              {couponTypeLabel(t)}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as CouponStatus | "");
            setPage(1);
          }}
          aria-label="Filter by status"
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white"
        >
          <option value="">All statuses</option>
          {COUPON_STATUSES.map((s) => (
            <option key={s} value={s}>
              {couponStatusLabel(s)}
            </option>
          ))}
        </select>
        <select
          value={publicFilter}
          onChange={(e) => {
            setPublicFilter(e.target.value as "" | "1" | "0");
            setPage(1);
          }}
          aria-label="Filter by visibility"
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white"
        >
          <option value="">Public and private</option>
          <option value="1">Public (on offers page)</option>
          <option value="0">Private (code only)</option>
        </select>
        {meta && <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{meta.total} coupon{meta.total === 1 ? "" : "s"}</span>}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-subtle transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300" data-testid="coupon-table">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Coupon</th>
                <th className="py-3.5 px-4">Type</th>
                <th className="py-3.5 px-4">Discount</th>
                <th className="py-3.5 px-4">Min. order</th>
                <th className="py-3.5 px-4">Used</th>
                <th className="py-3.5 px-4">Window</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/80 ${loading ? "opacity-60" : ""}`}>
              {coupons.map((coupon) => (
                <tr key={coupon.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition" data-testid={`coupon-row-${coupon.code}`}>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-500/20">
                        {coupon.code}
                      </span>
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
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-300 px-2.5 py-1 rounded text-[11px] font-bold">{couponTypeLabel(coupon.type)}</span>
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{valueText(coupon)}</td>
                  <td className="py-3.5 px-4 font-mono text-slate-900 dark:text-white">{formatMoney(coupon.min_order_amount)}</td>
                  <td className="py-3.5 px-4 font-mono text-slate-900 dark:text-white" data-testid={`coupon-used-${coupon.code}`}>
                    {coupon.used_count}
                    <span className="text-slate-400"> / {coupon.usage_limit ?? "∞"}</span>
                    {coupon.usage_limit_per_customer !== null && <p className="text-[10px] text-slate-400 font-sans">{coupon.usage_limit_per_customer} per customer</p>}
                  </td>
                  <td className="py-3.5 px-4 text-[11px] text-slate-500 dark:text-slate-400">
                    <div>From {formatDate(coupon.starts_at)}</div>
                    <div>To {formatDate(coupon.ends_at)}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${STATUS_STYLE[coupon.status]}`} data-testid={`coupon-status-${coupon.code}`}>
                      {coupon.status === "active" ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      {couponStatusLabel(coupon.status)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    {canManage && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => void handleToggle(coupon)}
                          disabled={busyId === coupon.id}
                          className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                          data-testid={`coupon-toggle-${coupon.code}`}
                        >
                          {coupon.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          onClick={() => setDialog({ mode: "edit", coupon })}
                          className="p-1.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Edit coupon"
                          aria-label={`Edit ${coupon.code}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleting(coupon)}
                          className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Delete coupon"
                          aria-label={`Delete ${coupon.code}`}
                          data-testid={`coupon-delete-${coupon.code}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && coupons.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <Tag className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                    {filtersActive ? "No coupon matches these filters." : "No coupons yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Page {meta.current_page} of {meta.last_page}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={meta.current_page <= 1 || loading}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                disabled={meta.current_page >= meta.last_page || loading}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {dialog && (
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
  dialog: NonNullable<FormDialog>;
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
