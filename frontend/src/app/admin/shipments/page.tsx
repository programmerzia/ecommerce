"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Tabs } from "@/components/admin/Tabs";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { BulkResultDialog } from "@/components/admin/BulkResultDialog";
import { PrintSelected } from "@/components/admin/PrintSelected";
import { ConfirmMoveDialog } from "@/components/admin/ShipmentSection";
import { NoPermission, PageHeading, smallButton, usePagedList, filterInputClass } from "@/components/admin/ui";
import { formatDate } from "@/lib/formatters";
import {
  adminShipments,
  ApiError,
  bulkActionsFor,
  bulkHeadline,
  classifyShipmentError,
  CONFIRMED_SHIPMENT_MOVES,
  COURIER_FILTER_OPTIONS,
  formatMoney,
  legalShipmentMoves,
  localPhone,
  locations,
  shipmentFailureText,
  shipmentMoveLabel,
  shipmentStatusLabel,
  summariseBulk,
  type AdminShipment,
  type AdminShipmentRow,
  type BulkShipmentAction,
  type BulkSummary,
  type DeliveryZone,
  type ShipmentMove,
  type ShipmentStatus,
} from "@/lib/api";

const STATUSES: ShipmentStatus[] = ["pending", "pickup_requested", "picked_up", "in_transit", "out_for_delivery", "delivered", "delivery_failed", "returned_to_merchant", "cancelled"];

export default function AdminShipmentsPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const lang = bn ? "bn" : "en";
  const allowed = can("shipments.view");
  const canManage = can("shipments.manage");

  const [status, setStatus] = useState("all");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [selected, setSelected] = useState<(string | number)[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ summary: BulkSummary; title: string } | null>(null);
  const [confirming, setConfirming] = useState<{ row: AdminShipmentRow; move: ShipmentMove } | null>(null);
  // Rows seen on any page, so a selection that spans pages still knows each shipment's status and order.
  const seen = useRef<Map<string, AdminShipmentRow>>(new Map());

  const list = usePagedList(
    async (page, signal, { sort, filters }) => {
      const res = await adminShipments.list(
        { status, courier: filters.courier, zone: filters.zone, dateFrom: filters.date_from, dateTo: filters.date_to, q: filters.q, codUnsettled: filters.cod_unsettled === "1", sort, page, perPage: 20 },
        signal,
      );
      res.items.forEach((r) => seen.current.set(r.id, r));
      setCounts(res.counts);
      return res;
    },
    status,
    allowed,
    { initialSort: "-booked_at" },
  );

  useEffect(() => {
    locations.zones().then(setZones).catch(() => {});
  }, []);

  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const tabs = [
    { id: "all", label: { en: "All", bn: "সব" }, count: total },
    ...STATUSES.map((s) => ({ id: s, label: { en: shipmentStatusLabel(s, "en"), bn: shipmentStatusLabel(s, "bn") }, count: counts[s] ?? 0 })),
  ];

  const selectedRows = selected.map((id) => seen.current.get(String(id))).filter((r): r is AdminShipmentRow => Boolean(r));
  const orderIdFor = (id: string | number) => seen.current.get(String(id))?.order.id;
  const labelFor = (id: string | number) => {
    const row = seen.current.get(String(id));
    return row ? `#${row.order.order_number} · ${row.consignment_id}` : String(id);
  };

  const runBulk = async (action: BulkShipmentAction) => {
    setBusy(action);
    try {
      const response = await adminShipments.bulk(selected.map(String), action);
      const summary = summariseBulk(response, labelFor);
      setResult({ summary, title: shipmentMoveLabel(action, lang) });
      if (summary.succeeded > 0) toast.success(bulkHeadline(summary, lang));
      setSelected(summary.failures.map((f) => f.id));
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  const runOne = useCallback(
    async (row: AdminShipmentRow, move: ShipmentMove, note?: string): Promise<boolean> => {
      setBusy(`${row.id}:${move}`);
      try {
        const res: AdminShipment = await adminShipments.move(row.id, move, note);
        toast.success(`#${row.order.order_number}: ${shipmentStatusLabel(res.status, lang)}`);
        list.reload();
        return true;
      } catch (e) {
        const failure = classifyShipmentError(e);
        toast.error(failure.kind === "other" ? e : new ApiError("SHIPMENT_FAILED", shipmentFailureText(failure), 409));
        if (failure.kind === "invalid_transition" || failure.kind === "not_found") list.reload();
        return false;
      } finally {
        setBusy(null);
      }
    },
    // list.reload and toast are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang],
  );

  const columns: Column<AdminShipmentRow>[] = [
    {
      key: "consignment",
      header: { en: "Consignment", bn: "কনসাইনমেন্ট" },
      sortKey: "consignment_id",
      cell: (s) => (
        <div>
          <p className="font-mono font-bold text-slate-900 dark:text-white">{s.consignment_id}</p>
          {s.tracking_url && (
            <a href={s.tracking_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
              {bn ? "ট্র্যাকিং" : "Tracking"} <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      ),
    },
    {
      key: "order",
      header: { en: "Order", bn: "অর্ডার" },
      cell: (s) => (
        <div>
          <Link href={`/admin/orders/${s.order.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-black text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400" data-testid="shipment-order-link">
            #{s.order.order_number}
          </Link>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{s.order.customer_name} · <span className="font-mono">{localPhone(s.order.customer_phone)}</span></p>
          <span className="inline-block text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{zones.find((z) => z.code === s.order.delivery_zone_code)?.name_en ?? s.order.delivery_zone_code.replace(/_/g, " ")}</span>
        </div>
      ),
    },
    { key: "courier", header: { en: "Courier", bn: "কুরিয়ার" }, cell: (s) => <span className="font-bold">{s.courier_name}</span> },
    {
      key: "status",
      header: { en: "Status", bn: "অবস্থা" },
      sortKey: "status",
      cell: (s) => <StatusBadge status={s.status} kind="shipment" label={shipmentStatusLabel(s.status, lang)} />,
    },
    {
      key: "cod",
      header: { en: "COD", bn: "COD" },
      sortKey: "cod_amount",
      align: "right",
      cell: (s) => (
        <div className="text-right">
          <p className="font-mono font-bold">{formatMoney(s.cod_amount, lang)}</p>
          {s.status === "delivered" && s.cod_amount.amount > 0 && (
            <span className={`text-[10px] font-bold ${s.cod_settled ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}>{s.cod_settled ? (bn ? "সেটেলড" : "Settled") : bn ? "সেটেল বাকি" : "Unsettled"}</span>
          )}
        </div>
      ),
    },
    { key: "booked", header: { en: "Booked", bn: "বুক" }, sortKey: "booked_at", cell: (s) => <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">{s.booked_at ? formatDate(s.booked_at, lang) : "-"}</span> },
    { key: "delivered", header: { en: "Delivered", bn: "ডেলিভারি" }, sortKey: "delivered_at", cell: (s) => <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">{s.delivered_at ? formatDate(s.delivered_at, lang) : "-"}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (s) => {
        const moves = canManage ? legalShipmentMoves(s.status) : [];
        if (moves.length === 0) return null;
        return (
          <select
            aria-label={bn ? "শিপমেন্ট সরান" : "Move shipment"}
            value=""
            disabled={busy !== null}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const move = e.target.value as ShipmentMove;
              if (!move) return;
              if (CONFIRMED_SHIPMENT_MOVES.includes(move)) setConfirming({ row: s, move });
              else void runOne(s, move);
            }}
            className={filterInputClass}
            data-testid="shipment-row-move"
          >
            <option value="">{bn ? "সরান..." : "Move to..."}</option>
            {moves.map((m) => <option key={m} value={m}>{shipmentMoveLabel(m, lang)}</option>)}
          </select>
        );
      },
    },
  ];

  if (!allowed) return <NoPermission what="view shipments" />;

  const filterActive = status !== "all" || Object.values(list.filters).some(Boolean);
  const bulkMoves = bulkActionsFor(selectedRows.map((r) => r.status));

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <PageHeading
        eyebrow={bn ? "ডেলিভারি" : "Logistics"}
        title={bn ? "শিপমেন্ট" : "Shipments"}
        subtitle={bn ? "সব পার্সেল এক জায়গায়: অবস্থা বদলান, লেবেল ও প্যাকিং স্লিপ প্রিন্ট করুন।" : "Every parcel in one place: move statuses, print labels and packing slips."}
        action={<span className="text-xs text-slate-500 dark:text-slate-400">{list.meta?.total ?? "-"} {bn ? "টি" : "shipments"}</span>}
      />

      <Tabs tabs={tabs} value={status} onChange={(id) => { setStatus(id); setSelected([]); }} label={{ en: "Shipment status", bn: "শিপমেন্টের অবস্থা" }} />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Consignment, order #, phone, name...", bn: "কনসাইনমেন্ট, অর্ডার নং, ফোন, নাম..." } }}
        selects={[
          { key: "courier", label: { en: "Courier", bn: "কুরিয়ার" }, options: COURIER_FILTER_OPTIONS },
          { key: "zone", label: { en: "Zone", bn: "জোন" }, options: zones.map((z) => ({ value: z.code, label: z.name_en })) },
        ]}
        dateRange={{ fromKey: "date_from", toKey: "date_to", label: { en: "Booked", bn: "বুক" } }}
        extra={
          <button
            type="button"
            onClick={() => list.setFilter("cod_unsettled", list.filters.cod_unsettled === "1" ? "" : "1")}
            aria-pressed={list.filters.cod_unsettled === "1"}
            data-testid="filter-cod-unsettled"
            className={`px-3 py-2 rounded-xl text-xs font-bold transition ${list.filters.cod_unsettled === "1" ? "bg-amber-500 text-slate-950" : "bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20"}`}
          >
            {bn ? "COD সেটেল বাকি" : "COD unsettled"}
          </button>
        }
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div data-testid="shipments-list">
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(s) => s.id}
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
                {canManage &&
                  bulkMoves.map((m) => (
                    <button key={m} type="button" onClick={() => void runBulk(m)} disabled={busy !== null} className={smallButton} data-testid={`bulk-${m}`}>
                      {busy === m ? "..." : shipmentMoveLabel(m, lang)}
                    </button>
                  ))}
                {can("orders.view") && <PrintSelected orderIds={selected.map(orderIdFor).filter((id): id is string => Boolean(id))} />}
              </>
            )}
            rowProps={(s) => ({ "data-testid": "admin-shipment-row", "data-consignment": s.consignment_id })}
            caption={{ en: "Shipments", bn: "শিপমেন্ট" }}
            emptyTitle={filterActive ? { en: "No shipment matches these filters", bn: "ফিল্টারের সাথে কোনো শিপমেন্ট মেলেনি" } : { en: "No shipments yet", bn: "এখনও কোনো শিপমেন্ট নেই" }}
            emptyBody={{ en: "Book a courier parcel from a confirmed order and it appears here.", bn: "নিশ্চিত অর্ডার থেকে কুরিয়ার বুক করলে এখানে দেখা যাবে।" }}
          />
        </div>
      )}

      {result && <BulkResultDialog summary={result.summary} title={result.title} onClose={() => setResult(null)} />}
      {confirming && (
        <ConfirmMoveDialog
          move={confirming.move}
          shipment={{ courier_name: confirming.row.courier_name, consignment_id: confirming.row.consignment_id } as AdminShipment}
          busy={busy !== null}
          onClose={() => setConfirming(null)}
          onConfirm={async (note) => {
            if (await runOne(confirming.row, confirming.move, note)) setConfirming(null);
          }}
        />
      )}
    </div>
  );
}
