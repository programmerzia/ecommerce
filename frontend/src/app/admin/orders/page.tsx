"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Truck, PhoneCall, Package, Copy, ChevronLeft, ChevronRight, Eye, ShieldAlert } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useStaff } from "@/context/StaffContext";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { AdminOrderModal } from "@/components/admin/AdminOrderModal";
import { OrderActions } from "@/components/admin/OrderActions";
import { formatDate } from "@/lib/formatters";
import {
  adminOrders,
  applyOrderUpdate,
  formatMoney,
  locations,
  localPhone,
  paymentMethodCodes,
  paymentMethodLabel,
  paymentStatusCodes,
  paymentStatusLabel,
  riskReasonLabel,
  serializeError,
  statusLabel,
  statusTone,
  STATUS_BADGE_CLASS,
  type AdminOrderDetail,
  type AdminOrderRow,
  type DeliveryZone,
  type PaginationMeta,
  type SerializedApiError,
} from "@/lib/api";

const PER_PAGE = 20;
const SEARCH_DEBOUNCE_MS = 350;

/** Status chips send the order machine's own status to the API (`status=`). */
const STATUS_CHIPS: { id: string; label: string }[] = [
  { id: "all", label: "All Orders" },
  { id: "pending_confirmation", label: "Pending Call" },
  { id: "pending_payment", label: "Pending Payment" },
  { id: "confirmed", label: "Confirmed" },
  { id: "processing", label: "Packing" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

const selectClass =
  "w-full sm:w-auto bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-white px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500";

export default function AdminOrdersPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();

  const [rows, setRows] = useState<AdminOrderRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [status, setStatus] = useState("all");
  const [zone, setZone] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  // the dashboard links here with ?review=1; this page only renders after the staff session loads, so reading the URL at mount is safe
  const [needsReview, setNeedsReview] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("review") === "1");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  // Zone names come from the API, never from a hard-coded list.
  useEffect(() => {
    locations.zones().then(setZones).catch(() => {});
  }, []);
  const zoneName = useCallback((code: string) => zones.find((z) => z.code === code)?.name_en ?? code.replace(/_/g, " "), [zones]);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  const filtersKey = useMemo(() => JSON.stringify([status, zone, paymentStatus, paymentMethod, dateFrom, dateTo, needsReview]), [status, zone, paymentStatus, paymentMethod, dateFrom, dateTo, needsReview]);
  useEffect(() => setPage(1), [filtersKey]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    adminOrders
      .list({ status, zone, paymentStatus, paymentMethod, dateFrom, dateTo, needsReview, q: search, page, perPage: PER_PAGE }, controller.signal)
      .then((result) => {
        setRows(result.items);
        setMeta(result.meta);
        setError(null);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(serializeError(e));
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey, search, page, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // The row follows the server's answer: status, label and payment status come from it.
  const syncRow = useCallback((detail: AdminOrderDetail) => {
    setRows((current) => current.map((r) => (r.id === detail.id ? applyOrderUpdate(r, detail) : r)));
  }, []);

  const copyPhone = (phone: string) => {
    void navigator.clipboard?.writeText(phone).then(() => toast.success(`Copied ${phone}`)).catch(() => {});
  };

  const filtered = needsReview || status !== "all" || zone !== "all" || paymentStatus !== "all" || paymentMethod !== "all" || dateFrom || dateTo || search;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Fulfillment Management</span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">Order Pipeline</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Verify COD by phone, confirm, pack and cancel. Shipping and returns arrive in later stages.</p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">{filtered ? "Matching Orders:" : "Total in Pipeline:"}</span>
          <span className="font-mono font-bold text-slate-900 dark:text-white bg-slate-200 dark:bg-slate-800 px-2.5 py-1 rounded-lg" data-testid="orders-total">
            {meta?.total ?? "-"}
          </span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl space-y-3 shadow-subtle transition-colors">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {STATUS_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setStatus(chip.id)}
              className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                status === chip.id
                  ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm"
                  : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {chip.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setNeedsReview((v) => !v)}
            aria-pressed={needsReview}
            data-testid="filter-needs-review"
            className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap inline-flex items-center gap-1.5 ${
              needsReview ? "bg-amber-500 text-slate-950 shadow-sm" : "bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Needs Review
          </button>
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 flex-wrap">
          <select value={zone} onChange={(e) => setZone(e.target.value)} className={selectClass} aria-label="Delivery zone">
            <option value="all">All Delivery Zones</option>
            {zones.map((z) => (
              <option key={z.code} value={z.code}>
                {z.name_en} ({formatMoney(z.base_fee, "en")})
              </option>
            ))}
          </select>
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={selectClass} aria-label="Payment method">
            <option value="all">All Payment Methods</option>
            {paymentMethodCodes.map((m) => (
              <option key={m} value={m}>{paymentMethodLabel(m, "en")}</option>
            ))}
          </select>
          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className={selectClass} aria-label="Payment status">
            <option value="all">All Payment Statuses</option>
            {paymentStatusCodes.map((p) => (
              <option key={p} value={p}>{paymentStatusLabel(p, "en")}</option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            From
            <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} className={selectClass} aria-label="Placed from" />
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            To
            <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} className={selectClass} aria-label="Placed to" />
          </label>
          <div className="relative w-full lg:w-64 lg:ml-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Order #, Phone, Name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && rows.length === 0 ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3 shadow-subtle">
          <Package className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No matching orders found</p>
          <p className="text-xs text-slate-500">Try adjusting your status filter or search keywords.</p>
        </div>
      ) : (
        <div className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`} data-testid="admin-orders-list">
          {rows.map((order) => (
            <div key={order.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition shadow-subtle" data-testid="admin-order-row" data-order-number={order.order_number}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono font-black text-slate-900 dark:text-white text-sm">#{order.order_number}</span>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(order.placed_at, "en")}</span>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${STATUS_BADGE_CLASS[statusTone(order.display_status)]}`} data-testid="row-status">
                    {statusLabel(order.display_status, language === "bn" ? "bn" : "en")}
                  </span>
                  <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                    {paymentMethodLabel(order.payment_method, "en")} ({paymentStatusLabel(order.payment_status, "en")})
                  </span>
                  {order.needs_review && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 rounded-full" title={order.risk_reasons.map(riskReasonLabel).join(", ")} data-testid="row-needs-review">
                      <ShieldAlert className="w-3 h-3" /> Needs review
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Total:</span>
                  <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">{formatMoney(order.grand_total, "en")}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Customer & Destination</span>
                  <p className="font-bold text-slate-900 dark:text-white">{order.customer_name}</p>
                  <div className="flex items-center gap-2">
                    <a href={`tel:${localPhone(order.customer_phone)}`} className="font-mono text-emerald-600 dark:text-emerald-400 hover:underline font-bold inline-flex items-center gap-1" title="Click to call customer">
                      <PhoneCall className="w-3 h-3" />
                      <span>{localPhone(order.customer_phone)}</span>
                    </a>
                    <button onClick={() => copyPhone(localPhone(order.customer_phone))} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded" title="Copy Phone Number">
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="inline-block mt-1 text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded">{zoneName(order.delivery_zone_code)}</span>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Consignment</span>
                  <p className="text-slate-700 dark:text-slate-300">{order.item_count} item(s)</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Channel: {order.channel}</p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Logistics Dispatch</span>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 inline-flex items-start gap-1.5">
                    <Truck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>Open the details to book or track the parcel.</span>
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                <button onClick={() => setOpenId(order.id)} className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 font-bold" data-testid="order-details">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Details, history & notes</span>
                </button>
                {can("orders.view") && (
                  <OrderActions orderId={order.id} orderNumber={order.order_number} status={order.status} onUpdated={syncRow} onConflict={reload} />
                )}
              </div>
            </div>
          ))}

          {meta && meta.last_page > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2">
              <span>
                Page {meta.current_page} of {meta.last_page} • {meta.total} orders
              </span>
              <div className="flex items-center gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                <button onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))} disabled={page >= meta.last_page || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {openId && <AdminOrderModal orderId={openId} zoneName={zoneName} onClose={() => setOpenId(null)} onChanged={syncRow} />}
    </div>
  );
}
