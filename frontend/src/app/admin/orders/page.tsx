"use client";

import { copyText } from "@/lib/clipboard";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PhoneCall, Copy, Eye, ExternalLink, ShieldAlert } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useStaff } from "@/context/StaffContext";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { AdminOrderModal } from "@/components/admin/AdminOrderModal";
import { OrderActions } from "@/components/admin/OrderActions";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Tabs } from "@/components/admin/Tabs";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { BulkResultDialog } from "@/components/admin/BulkResultDialog";
import { ExportButton } from "@/components/admin/ExportButton";
import { PrintSelected } from "@/components/admin/PrintSelected";
import { ConfirmDialog, filterInputClass, inputClass, labelClass, smallButton, usePagedList } from "@/components/admin/ui";
import { formatDate } from "@/lib/formatters";
import {
  adminOrders,
  applyOrderUpdate,
  bulkHeadline,
  COURIER_FILTER_OPTIONS,
  formatMoney,
  loadAllDistricts,
  locations,
  localPhone,
  paymentMethodCodes,
  paymentMethodLabel,
  paymentStatusCodes,
  paymentStatusLabel,
  riskReasonLabel,
  type AdminOrderDetail,
  type AdminOrderRow,
  type ApiLocation,
  type BulkSummary,
  type DeliveryZone,
  summariseBulk,
} from "@/lib/api";

/** Status tabs send the order machine's own status to the API (`status=`). "" means all. */
const STATUS_TABS = [
  { id: "all", label: { en: "All orders", bn: "সব অর্ডার" } },
  { id: "pending_confirmation", label: { en: "Pending call", bn: "কলের অপেক্ষায়" } },
  { id: "pending_payment", label: { en: "Pending payment", bn: "পেমেন্টের অপেক্ষায়" } },
  { id: "confirmed", label: { en: "Confirmed", bn: "নিশ্চিত" } },
  { id: "processing", label: { en: "Packing", bn: "প্যাকিং" } },
  { id: "completed", label: { en: "Completed", bn: "সম্পন্ন" } },
  { id: "cancelled", label: { en: "Cancelled", bn: "বাতিল" } },
];

export default function AdminOrdersPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const bn = language === "bn";
  const lang = bn ? "bn" : "en";

  // the dashboard links here with ?review=1; this page only renders after the staff session loads, so reading the URL at mount is safe
  // ...and with ?status=pending_confirmation for the confirmation queue
  const [status, setStatus] = useState(() => {
    const wanted = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("status") : null;
    return STATUS_TABS.some((t) => t.id === wanted) ? (wanted as string) : "all";
  });
  const initialReview = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("review") === "1";
  const list = usePagedList(
    (page, signal, { sort, filters }) =>
      adminOrders.list(
        {
          status,
          zone: filters.zone,
          paymentStatus: filters.payment_status,
          paymentMethod: filters.payment_method,
          dateFrom: filters.date_from,
          dateTo: filters.date_to,
          needsReview: filters.review === "1",
          districtId: filters.district_id,
          courier: filters.courier,
          hasShipment: filters.has_shipment,
          couponCode: filters.coupon_code,
          minTotal: filters.min_total,
          maxTotal: filters.max_total,
          q: filters.q,
          sort,
          page,
          perPage: 20,
        },
        signal,
      ),
    status,
    true,
    { initialSort: "-placed_at", initialFilters: initialReview ? { review: "1" } : {} },
  );
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [districts, setDistricts] = useState<ApiLocation[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<(string | number)[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ summary: BulkSummary; title: string } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showMore, setShowMore] = useState(false);
  const rowsSeen = useRef<Map<string, AdminOrderRow>>(new Map());
  list.items.forEach((o) => rowsSeen.current.set(o.id, o));
  const canManage = can("orders.manage");
  const canCancel = can("orders.cancel");

  // Zone names come from the API, never from a hard-coded list.
  useEffect(() => {
    locations.zones().then(setZones).catch(() => {});
  }, []);
  // The district list is only needed once the extra filters are open.
  useEffect(() => {
    if (showMore && districts.length === 0) loadAllDistricts().then(setDistricts).catch(() => {});
  }, [showMore, districts.length]);

  const orderLabel = (id: string | number) => {
    const row = rowsSeen.current.get(String(id));
    return row ? `#${row.order_number} · ${row.customer_name}` : String(id);
  };

  const runBulk = async (action: "confirm" | "process" | "cancel", reason?: string) => {
    setBusy(action);
    try {
      const response = await adminOrders.bulk(selected.map(String), action, { reason });
      const summary = summariseBulk(response, orderLabel);
      setResult({ summary, title: action === "confirm" ? (bn ? "অর্ডার নিশ্চিত" : "Confirm orders") : action === "process" ? (bn ? "প্যাকিংয়ে নেওয়া" : "Start packing") : bn ? "অর্ডার বাতিল" : "Cancel orders" });
      if (summary.succeeded > 0) toast.success(bulkHeadline(summary, lang));
      setSelected(summary.failures.map((f) => f.id));
      setCancelling(false);
      setCancelReason("");
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };
  const zoneName = useCallback((code: string) => zones.find((z) => z.code === code)?.name_en ?? code.replace(/_/g, " "), [zones]);

  // The row follows the server's answer: status, label and payment status come from it.
  const syncRow = useCallback((detail: AdminOrderDetail) => list.setItems((current) => current.map((r) => (r.id === detail.id ? applyOrderUpdate(r, detail) : r))), [list.setItems]);

  const copyPhone = (phone: string) => void copyText(phone).then(() => toast.success(`Copied ${phone}`)).catch(() => {});

  const needsReview = list.filters.review === "1";
  const f = list.filters;
  const filtered = needsReview || status !== "all" || Object.entries(f).some(([k, v]) => k !== "review" && v);

  const columns: Column<AdminOrderRow>[] = [
    {
      key: "order",
      header: { en: "Order", bn: "অর্ডার" },
      sortKey: "order_number",
      cell: (o) => (
        <div>
          <Link href={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-black text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400">
            #{o.order_number}
          </Link>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{o.item_count} {bn ? "আইটেম" : "item(s)"} · {o.channel}</p>
        </div>
      ),
    },
    { key: "placed", header: { en: "Placed", bn: "সময়" }, sortKey: "placed_at", cell: (o) => <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">{formatDate(o.placed_at, lang)}</span> },
    {
      key: "customer",
      header: { en: "Customer", bn: "কাস্টমার" },
      sortKey: "customer_name",
      cell: (o) => (
        <div className="space-y-0.5">
          <p className="font-bold text-slate-900 dark:text-white">{o.customer_name}</p>
          <div className="flex items-center gap-1.5">
            <a href={`tel:${localPhone(o.customer_phone)}`} onClick={(e) => e.stopPropagation()} className="font-mono text-emerald-600 dark:text-emerald-400 hover:underline font-bold inline-flex items-center gap-1" title="Call customer">
              <PhoneCall className="w-3 h-3" /> {localPhone(o.customer_phone)}
            </a>
            <button type="button" onClick={(e) => { e.stopPropagation(); copyPhone(localPhone(o.customer_phone)); }} className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white" aria-label="Copy phone number">
              <Copy className="w-3 h-3" />
            </button>
          </div>
          <span className="inline-block text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded">{zoneName(o.delivery_zone_code)}</span>
        </div>
      ),
    },
    {
      key: "status",
      header: { en: "Status", bn: "অবস্থা" },
      sortKey: "status",
      cell: (o) => (
        <div className="space-y-1">
          <span data-testid="row-status"><StatusBadge status={o.display_status} kind="display" /></span>
          {o.needs_review && (
            <span className="flex items-center gap-1 text-[10px] font-bold text-amber-800 dark:text-amber-300" title={o.risk_reasons.map(riskReasonLabel).join(", ")} data-testid="row-needs-review">
              <ShieldAlert className="w-3 h-3" /> {bn ? "রিভিউ দরকার" : "Needs review"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "payment",
      header: { en: "Payment", bn: "পেমেন্ট" },
      cell: (o) => (
        <div className="space-y-1">
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">{paymentMethodLabel(o.payment_method, lang)}</span>
          <div><StatusBadge status={o.payment_status} kind="payment" label={paymentStatusLabel(o.payment_status, lang)} /></div>
        </div>
      ),
    },
    { key: "total", header: { en: "Total", bn: "মোট" }, sortKey: "grand_total", align: "right", cell: (o) => <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{formatMoney(o.grand_total, lang)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (o) => (
        <div className="flex flex-wrap items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => setOpenId(o.id)} className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400" data-testid="order-details" title={bn ? "দ্রুত দেখুন" : "Quick view"}>
            <Eye className="w-3.5 h-3.5" />
          </button>
          <Link href={`/admin/orders/${o.id}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400" title={bn ? "পুরো পাতা" : "Open full page"}>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          {can("orders.view") && <OrderActions orderId={o.id} orderNumber={o.order_number} status={o.status} onUpdated={syncRow} onConflict={list.reload} />}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">{bn ? "ফুলফিলমেন্ট" : "Fulfillment management"}</span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">{bn ? "অর্ডার পাইপলাইন" : "Order pipeline"}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "ফোনে নিশ্চিত করুন, প্যাক করুন, শিপ করুন বা বাতিল করুন।" : "Verify COD by phone, confirm, pack, ship and cancel."}</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">{filtered ? (bn ? "মিলেছে:" : "Matching orders:") : bn ? "পাইপলাইনে মোট:" : "Total in pipeline:"}</span>
          <span className="font-mono font-bold text-slate-900 dark:text-white bg-slate-200 dark:bg-slate-800 px-2.5 py-1 rounded-lg" data-testid="orders-total">
            {list.meta?.total ?? "-"}
          </span>
        </div>
      </div>

      <Tabs tabs={STATUS_TABS} value={status} onChange={setStatus} label={{ en: "Order status", bn: "অর্ডারের অবস্থা" }} />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Search order #, phone, name...", bn: "অর্ডার নং, ফোন, নাম..." } }}
        selects={[
          { key: "zone", label: { en: "Zone", bn: "জোন" }, options: zones.map((z) => ({ value: z.code, label: `${z.name_en} (${formatMoney(z.base_fee, "en")})` })) },
          { key: "payment_method", label: { en: "Payment method", bn: "পেমেন্ট মাধ্যম" }, options: paymentMethodCodes.map((m) => ({ value: m, label: paymentMethodLabel(m, lang) })) },
          { key: "payment_status", label: { en: "Payment status", bn: "পেমেন্টের অবস্থা" }, options: paymentStatusCodes.map((p) => ({ value: p, label: paymentStatusLabel(p, lang) })) },
        ]}
        dateRange={{ fromKey: "date_from", toKey: "date_to", label: { en: "Placed", bn: "তারিখ" } }}
        extra={
          <>
          <button type="button" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className={smallButton} data-testid="orders-more-filters">
            {showMore ? (bn ? "কম ফিল্টার" : "Fewer filters") : bn ? "আরও ফিল্টার" : "More filters"}
          </button>
          <ExportButton
            path="/admin/exports/orders"
            query={{ from: f.date_from, to: f.date_to }}
            filename="orders.csv"
            visible={can("reports.export")}
            label={{ en: "Export CSV", bn: "সিএসভি এক্সপোর্ট" }}
          />
          <button
            type="button"
            onClick={() => list.setFilter("review", needsReview ? "" : "1")}
            aria-pressed={needsReview}
            data-testid="filter-needs-review"
            className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${needsReview ? "bg-amber-500 text-slate-950" : "bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20"}`}
          >
            <ShieldAlert className="w-3.5 h-3.5" /> {bn ? "রিভিউ দরকার" : "Needs review"}
          </button>
          </>
        }
      />

      {showMore && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs" data-testid="orders-extra-filters">
          <div>
            <label className={labelClass} htmlFor="of-district">{bn ? "জেলা" : "District"}</label>
            <select id="of-district" value={f.district_id ?? ""} onChange={(e) => list.setFilter("district_id", e.target.value)} className={`${filterInputClass} w-full`}>
              <option value="">{bn ? "সব জেলা" : "All districts"}</option>
              {districts.map((d) => <option key={d.id} value={String(d.id)}>{bn ? d.name_bn || d.name_en : d.name_en}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="of-courier">{bn ? "কুরিয়ার" : "Courier"}</label>
            <select id="of-courier" value={f.courier ?? ""} onChange={(e) => list.setFilter("courier", e.target.value)} className={`${filterInputClass} w-full`}>
              <option value="">{bn ? "সব" : "Any"}</option>
              {COURIER_FILTER_OPTIONS.map((c) => <option key={c.value} value={c.value}>{bn ? c.label.bn : c.label.en}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="of-ship">{bn ? "শিপমেন্ট" : "Shipment"}</label>
            <select id="of-ship" value={f.has_shipment ?? ""} onChange={(e) => list.setFilter("has_shipment", e.target.value)} className={`${filterInputClass} w-full`}>
              <option value="">{bn ? "যেকোনো" : "Either"}</option>
              <option value="1">{bn ? "শিপমেন্ট আছে" : "Has a shipment"}</option>
              <option value="0">{bn ? "শিপমেন্ট নেই" : "No shipment yet"}</option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="of-coupon">{bn ? "কুপন কোড" : "Coupon code"}</label>
            <input id="of-coupon" value={f.coupon_code ?? ""} onChange={(e) => list.setFilter("coupon_code", e.target.value)} className={`${inputClass} font-mono uppercase`} />
          </div>
          <div>
            <label className={labelClass} htmlFor="of-min">{bn ? "ন্যূনতম মোট (৳)" : "Min total (৳)"}</label>
            <input id="of-min" inputMode="decimal" value={f.min_total ?? ""} onChange={(e) => list.setFilter("min_total", e.target.value)} className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className={labelClass} htmlFor="of-max">{bn ? "সর্বোচ্চ মোট (৳)" : "Max total (৳)"}</label>
            <input id="of-max" inputMode="decimal" value={f.max_total ?? ""} onChange={(e) => list.setFilter("max_total", e.target.value)} className={`${inputClass} font-mono`} />
          </div>
        </div>
      )}

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div data-testid="admin-orders-list">
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(o) => o.id}
            loading={list.loading}
            sort={list.sort}
            onSortChange={list.setSort}
            meta={list.meta}
            onPage={list.setPage}
            selectable
            selected={selected}
            onSelectionChange={setSelected}
            bulkActions={() => (
              <>
                {canManage && (
                  <>
                    <button type="button" onClick={() => void runBulk("confirm")} disabled={busy !== null} className={smallButton} data-testid="bulk-confirm">{busy === "confirm" ? "..." : bn ? "নিশ্চিত করুন" : "Confirm"}</button>
                    <button type="button" onClick={() => void runBulk("process")} disabled={busy !== null} className={smallButton} data-testid="bulk-process">{busy === "process" ? "..." : bn ? "প্যাকিংয়ে নিন" : "Process"}</button>
                  </>
                )}
                {canCancel && <button type="button" onClick={() => setCancelling(true)} disabled={busy !== null} className={`${smallButton} text-rose-700 dark:text-rose-400`} data-testid="bulk-cancel">{bn ? "বাতিল করুন" : "Cancel orders"}</button>}
                <PrintSelected orderIds={selected.map(String)} />
              </>
            )}
            onRowClick={(o) => router.push(`/admin/orders/${o.id}`)}
            rowProps={(o) => ({ "data-testid": "admin-order-row", "data-order-number": o.order_number })}
            caption={{ en: "Orders", bn: "অর্ডার" }}
            emptyTitle={{ en: "No matching orders found", bn: "কোনো অর্ডার পাওয়া যায়নি" }}
            emptyBody={{ en: "Try another status tab or clear the filters.", bn: "অন্য ট্যাব দেখুন বা ফিল্টার মুছুন।" }}
          />
        </div>
      )}

      {result && <BulkResultDialog summary={result.summary} title={result.title} onClose={() => setResult(null)} />}
      {cancelling && (
        <ConfirmDialog title={bn ? `${selected.length}টি অর্ডার বাতিল?` : `Cancel ${selected.length} order(s)?`} confirmLabel={bn ? "বাতিল করুন" : "Cancel orders"} busy={busy === "cancel"} onConfirm={() => (cancelReason.trim() ? void runBulk("cancel", cancelReason) : undefined)} onClose={() => setCancelling(false)}>
          <p>{bn ? "স্টক রিজার্ভেশন ছেড়ে দেওয়া হবে। যেগুলো বাতিল করা যায় না সেগুলো ফলাফলে দেখাবে।" : "Stock reservations are released. Orders that cannot be cancelled are listed in the result."}</p>
          <label className={labelClass} htmlFor="bulk-cancel-reason">{bn ? "কারণ (আবশ্যক)" : "Reason (required)"}</label>
          <input id="bulk-cancel-reason" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={500} className={inputClass} data-testid="bulk-cancel-reason" />
          {cancelReason.trim() === "" && <p className="text-[11px] text-slate-400">{bn ? "কারণ লিখলে বাতিল করা যাবে।" : "Enter a reason to cancel."}</p>}
        </ConfirmDialog>
      )}

      {openId && <AdminOrderModal orderId={openId} zoneName={zoneName} onClose={() => setOpenId(null)} onChanged={syncRow} />}
    </div>
  );
}
