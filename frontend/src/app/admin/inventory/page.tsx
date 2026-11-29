"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Minus, ArrowUpDown, Check, PackagePlus, History, Gauge, FileUp } from "lucide-react";
import Link from "next/link";
import { useToast } from "@/components/common/ToastProvider";
import { useStaff } from "@/context/StaffContext";
import { ErrorState } from "@/components/common/ErrorState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Tabs } from "@/components/admin/Tabs";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { smallButton, usePagedList } from "@/components/admin/ui";
import { BulkAdjustDialog } from "@/components/admin/BulkAdjustDialog";
import { BulkResultDialog } from "@/components/admin/BulkResultDialog";
import { ExportButton } from "@/components/admin/ExportButton";
import { ImportDialog } from "@/components/admin/ImportDialog";
import { MOVEMENT_LABEL as MOVEMENT_LABELS, StockMovementsPanel } from "@/components/admin/StockMovementsPanel";
import { NoPermission } from "@/components/admin/ui";
import {
  ApiError,
  adjustDelta,
  adminInventory,
  bulkHeadline,
  inventoryImportReport,
  inventoryImportTemplate,
  inventoryTools,
  newIdempotencyKey,
  type AdminInventoryRow,
  type BulkSummary,
  type InventoryImportMode,
  type PaginationMeta,
  type ReceiveReason,
  type StockMovement,
} from "@/lib/api";

const PER_PAGE = 20;

type Dialog = { kind: "receive" | "adjust" | "threshold"; row: AdminInventoryRow } | null;

const inputClass =
  "w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500";
const labelClass = "block text-slate-700 dark:text-slate-300 font-bold mb-1";

const ADJUST_REASONS = [
  "Damaged Unit / Transit Loss",
  "Physical Warehouse Cycle Count Correction",
  "Customer Return Inspected & Restocked",
  "Supplier Restock Shipment",
];

const MOVEMENT_LABEL = Object.fromEntries(Object.entries(MOVEMENT_LABELS).map(([type, label]) => [type, label.en])) as Record<StockMovement["type"], string>;

const variantLabel = (row: AdminInventoryRow): string => row.variant_label_en ?? "";

export default function AdminInventoryPage() {
  const { can } = useStaff();
  const toast = useToast();

  // the dashboard links here with ?tab=low or ?tab=out
  const [tab, setTab] = useState<"all" | "low" | "out">(() => {
    const wanted = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
    return wanted === "low" || wanted === "out" ? wanted : "all";
  });
  const [counts, setCounts] = useState<{ low: number; out: number } | null>(null);
  // /admin/products/<id> (Stock tab) links here with ?q=<sku>
  const initialQuery = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("q") ?? "") : "";
  const list = usePagedList(
    (page, signal, { sort, filters }) => adminInventory.list({ q: filters.q, lowStock: tab === "low", outOfStock: tab === "out", sort, page, perPage: PER_PAGE }),
    tab,
    can("inventory.view"),
    { initialFilters: initialQuery ? { q: initialQuery } : {} },
  );
  const { items: rows, meta, loading, reload } = list;

  const [view, setView] = useState<"levels" | "movements">(() => {
    const wanted = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("view") : null;
    return wanted === "movements" ? "movements" : "levels";
  });
  const [selected, setSelected] = useState<(string | number)[]>([]);
  const [bulkAdjusting, setBulkAdjusting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<BulkSummary | null>(null);
  const seen = useRef<Map<number, AdminInventoryRow>>(new Map());
  rows.forEach((r) => seen.current.set(r.variant_id, r));
  const selectedRows = selected.map((id) => seen.current.get(Number(id))).filter((r): r is AdminInventoryRow => Boolean(r));
  // Variants without their own alert level use the store-wide setting: any row says what it is.
  const storeThreshold = rows.find((r) => r.low_stock_threshold === null)?.effective_low_stock_threshold;

  const [dialog, setDialog] = useState<Dialog>(null);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Dialog fields
  const [quantity, setQuantity] = useState("10");
  const [receiveReason, setReceiveReason] = useState<ReceiveReason>("purchase");
  const [note, setNote] = useState("");
  const [adjustType, setAdjustType] = useState<"add" | "remove">("remove");
  const [adjustReason, setAdjustReason] = useState(ADJUST_REASONS[0]);
  const [thresholdText, setThresholdText] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  // One Idempotency-Key per submit attempt; a retry of the same attempt reuses it, a new dialog gets a new one.
  const attemptKey = useRef<string>(newIdempotencyKey());

  // Movement history
  const [historyRow, setHistoryRow] = useState<AdminInventoryRow | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [movementMeta, setMovementMeta] = useState<PaginationMeta | null>(null);
  const [movementsLoading, setMovementsLoading] = useState(false);

  const flash = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Alert counts for the cards: one tiny query each (the API has no totals endpoint)
  useEffect(() => {
    let cancelled = false;
    Promise.all([adminInventory.list({ lowStock: true, perPage: 1 }), adminInventory.list({ outOfStock: true, perPage: 1 })])
      .then(([low, out]) => !cancelled && setCounts({ low: low.meta.total, out: out.meta.total }))
      .catch(() => {
        // the cards just stay blank; the table already reports real errors
      });
    return () => {
      cancelled = true;
    };
  }, [list.items]);

  const loadMovements = useCallback(
    async (row: AdminInventoryRow, nextPage = 1) => {
      setMovementsLoading(true);
      try {
        const result = await adminInventory.movements(row.variant_id, nextPage, 10);
        setMovements((prev) => (nextPage === 1 ? result.items : [...prev, ...result.items]));
        setMovementMeta(result.meta);
      } catch (e) {
        toast.error(e);
      } finally {
        setMovementsLoading(false);
      }
    },
    [toast],
  );

  const openHistory = (row: AdminInventoryRow) => {
    setHistoryRow(row);
    setMovements([]);
    setMovementMeta(null);
    void loadMovements(row, 1);
  };

  const openDialog = (kind: "receive" | "adjust" | "threshold", row: AdminInventoryRow) => {
    attemptKey.current = newIdempotencyKey();
    setFieldError(null);
    setQuantity("10");
    setNote("");
    setReceiveReason("purchase");
    setAdjustType(kind === "adjust" ? "remove" : "add");
    setAdjustReason(ADJUST_REASONS[0]);
    setThresholdText(row.low_stock_threshold === null ? "" : String(row.low_stock_threshold));
    setDialog({ kind, row });
  };

  const afterWrite = (row: AdminInventoryRow, message: string) => {
    setDialog(null);
    flash(message);
    reload();
    if (historyRow?.variant_id === row.variant_id) void loadMovements(row, 1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog) return;
    const { kind, row } = dialog;
    setFieldError(null);
    setSaving(true);
    try {
      if (kind === "receive") {
        if (!/^\d+$/.test(quantity.trim()) || Number(quantity) < 1) {
          setFieldError("Enter a whole number of units, 1 or more.");
          return;
        }
        const level = await adminInventory.receive(row.variant_id, { quantity: Number(quantity), reason: receiveReason, note: note.trim() || undefined }, attemptKey.current);
        afterWrite(row, `Received ${quantity} units of ${row.sku}. On hand is now ${level.on_hand}.`);
      } else if (kind === "adjust") {
        const delta = adjustDelta(adjustType, quantity);
        if (delta === null) {
          setFieldError("Enter a whole number of units, 1 or more.");
          return;
        }
        const level = await adminInventory.adjust(row.variant_id, { delta, reason: adjustReason }, attemptKey.current);
        afterWrite(row, `Stock for ${row.sku} updated to ${level.on_hand} units.`);
      } else {
        const trimmed = thresholdText.trim();
        if (trimmed !== "" && !/^\d+$/.test(trimmed)) {
          setFieldError("Enter a whole number, or leave empty for no alert.");
          return;
        }
        await adminInventory.setThreshold(row.variant_id, trimmed === "" ? null : Number(trimmed));
        afterWrite(row, trimmed === "" ? `Low-stock alert cleared for ${row.sku}.` : `Low-stock alert for ${row.sku} set to ${trimmed}.`);
      }
    } catch (err) {
      // Same key only when the outcome is unknown (network, 5xx, still in progress): the API then replays instead of moving stock twice.
      // A refusal means nothing happened, and the next attempt may carry a different body, so it gets a fresh key.
      const unknownOutcome = err instanceof ApiError && (err.status === 0 || err.status >= 500 || err.code === "IDEMPOTENCY_IN_PROGRESS");
      if (!unknownOutcome) attemptKey.current = newIdempotencyKey();
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") {
        const first = Object.values(err.errors ?? {}).flat()[0];
        setFieldError(first ? String(first) : err.message);
      } else if (err instanceof ApiError && err.code === "OUT_OF_STOCK") {
        // a decrease below the reserved units: the API names how many are free
        setFieldError(err.message);
      } else {
        toast.error(err);
      }
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<AdminInventoryRow>[] = [
    { key: "sku", header: "SKU", sortKey: "variant_id", cell: (item) => <span className="font-mono font-bold text-slate-900 dark:text-white">{item.sku}</span> },
    {
      key: "product",
      header: { en: "Product & variant", bn: "প্রোডাক্ট ও ভ্যারিয়েন্ট" },
      cell: (item) => (
        <div className="flex items-center gap-2.5 min-w-[12rem]">
          {item.thumbnail_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.thumbnail_url} alt="" className="w-9 h-9 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-bold text-slate-900 dark:text-white line-clamp-1">{item.product_name_en}</p>
            <p className="text-slate-500 dark:text-slate-400 text-[11px]">{variantLabel(item)}</p>
          </div>
        </div>
      ),
    },
    {
      key: "available",
      header: { en: "Available", bn: "পাওয়া যাবে" },
      sortKey: "available",
      cell: (item) => <span className="font-mono text-base font-black text-slate-900 dark:text-white">{item.available}</span>,
    },
    { key: "on_hand", header: { en: "On hand", bn: "হাতে" }, sortKey: "on_hand", align: "right", cell: (item) => <span className="font-mono">{item.on_hand}</span> },
    { key: "reserved", header: { en: "Reserved", bn: "রিজার্ভ" }, sortKey: "reserved", align: "right", cell: (item) => <span className="font-mono">{item.reserved}</span> },
    {
      key: "threshold",
      header: { en: "Alert level", bn: "অ্যালার্ট লেভেল" },
      sortKey: "low_stock_threshold",
      cell: (item) => (item.low_stock_threshold === null ? (
          <span className="text-slate-400" title="The store-wide level from Settings">{item.effective_low_stock_threshold !== undefined ? `≤ ${item.effective_low_stock_threshold} (store)` : "none"}</span>
        ) : (
          <span className="font-mono">{`≤ ${item.low_stock_threshold}`}</span>
        )),
    },
    {
      key: "health",
      header: { en: "Health", bn: "অবস্থা" },
      cell: (item) =>
        item.is_out_of_stock ? (
          <StatusBadge status="out_of_stock" label="Out of stock" />
        ) : item.is_low_stock ? (
          <StatusBadge status="low_stock" label={`Low stock (≤ ${item.effective_low_stock_threshold ?? item.low_stock_threshold})`} />
        ) : (
          <StatusBadge status="in_stock" label="Optimal" />
        ),
    },
    {
      key: "actions",
      header: { en: "Stock", bn: "স্টক" },
      align: "right",
      cell: (item) => (
        <div className="flex justify-end items-center gap-1.5 whitespace-nowrap">
          {can("inventory.adjust") && (
            <>
              <button onClick={() => openDialog("receive", item)} className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1 shadow-subtle">
                <PackagePlus className="w-3.5 h-3.5" /> <span>Receive</span>
              </button>
              <button onClick={() => openDialog("adjust", item)} className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1">
                <ArrowUpDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> <span>Adjust</span>
              </button>
              <button onClick={() => openDialog("threshold", item)} title="Low-stock alert level" aria-label={`Alert level for ${item.sku}`} className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 p-1.5 rounded-lg transition inline-flex items-center">
                <Gauge className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button onClick={() => openHistory(item)} title="Movement history" aria-label={`History of ${item.sku}`} className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 p-1.5 rounded-lg transition inline-flex items-center">
            <History className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  if (!can("inventory.view")) return <NoPermission what="view inventory" />;

  const dialogTitle = dialog?.kind === "receive" ? "Receive Stock" : dialog?.kind === "adjust" ? "Adjust Warehouse Inventory" : "Low-Stock Alert Level";

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Inventory & Warehousing</span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">SKU Stock Control</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Monitor real-time warehouse inventory, stock reserves, and low-inventory warnings</p>
        </div>
        {view === "levels" && (
          <div className="flex flex-wrap items-center gap-2">
            {can("inventory.adjust") && (
              <button type="button" onClick={() => setImporting(true)} className={`${smallButton} inline-flex items-center gap-1.5 py-2`} data-testid="inventory-import">
                <FileUp className="w-3.5 h-3.5" /> Import CSV
              </button>
            )}
            <ExportButton path="/admin/exports/inventory" filename="inventory.csv" visible={can("reports.export")} />
          </div>
        )}
      </div>

      <Tabs
        value={view}
        onChange={(v) => {
          setView(v as "levels" | "movements");
          window.history.replaceState(window.history.state, "", v === "movements" ? "?view=movements" : window.location.pathname);
        }}
        label={{ en: "Inventory view", bn: "ইনভেন্টরি ভিউ" }}
        tabs={[
          { id: "levels", label: { en: "Stock levels", bn: "স্টক লেভেল" } },
          { id: "movements", label: { en: "Stock movements", bn: "স্টক মুভমেন্ট" } },
        ]}
      />

      {/* Toast Alert */}
      {toastMessage && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {view === "movements" ? (
        <StockMovementsPanel />
      ) : (
      <>
      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Total tracked SKUs" value={tab === "all" && !list.filters.q ? (meta?.total ?? "-") : "-"} />
        <StatCard label="Units on hand (this page)" value={rows.reduce((sum, r) => sum + r.on_hand, 0)} />
        <StatCard label="Low stock alerts" value={counts?.low ?? "-"} tone="warning" />
        <StatCard label="Out of stock" value={counts?.out ?? "-"} tone="danger" />
      </div>

      <Tabs
        value={tab}
        onChange={(t) => setTab(t as "all" | "low" | "out")}
        label={{ en: "Stock level", bn: "স্টকের অবস্থা" }}
        tabs={[
          { id: "all", label: { en: "All", bn: "সব" } },
          { id: "low", label: { en: "Low stock", bn: "কম স্টক" }, count: counts?.low },
          { id: "out", label: { en: "Out of stock", bn: "স্টক শেষ" }, count: counts?.out },
        ]}
      />

      <FilterBar values={list.filters} onChange={list.setFilters} search={{ placeholder: { en: "Search SKU code or product...", bn: "এসকেইউ বা প্রোডাক্ট..." } }} />
      <p className="text-[11px] text-slate-500 dark:text-slate-400" data-testid="threshold-hint">
        Variants without their own alert level use the store-wide level{storeThreshold !== undefined ? ` (currently ≤ ${storeThreshold})` : ""}. {can("settings.view") ? <Link href="/admin/settings" className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Change it in Settings</Link> : "Ask an admin to change it in Settings."}
      </p>

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.variant_id}
          loading={loading}
          sort={list.sort}
          onSortChange={list.setSort}
          meta={meta}
          onPage={list.setPage}
          selectable={can("inventory.adjust")}
          selected={selected}
          onSelectionChange={setSelected}
          bulkActions={() => (
            <button type="button" onClick={() => setBulkAdjusting(true)} className={smallButton} data-testid="bulk-adjust-open">
              Adjust selected
            </button>
          )}
          caption="Inventory"
          emptyTitle={{ en: "No stock records match these filters", bn: "ফিল্টারের সাথে কোনো স্টক মেলেনি" }}
        />
      )}

      {/* Stock Movement Audit Log */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl space-y-4 shadow-subtle transition-colors">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Stock Movement Audit Trail</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {historyRow ? `Ledger of ${historyRow.sku} (${historyRow.product_name_en})` : "Choose the history button on a SKU to see its ledger"}
            </p>
          </div>
          <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">AUDIT READY</span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
          {movements.map((mov) => {
            const delta = mov.on_hand_delta !== 0 ? mov.on_hand_delta : mov.reserved_delta;
            const unit = mov.on_hand_delta !== 0 ? "units" : "reserved";
            return (
              <div key={mov.id} className="py-2.5 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-white">{MOVEMENT_LABEL[mov.type] ?? mov.type}</p>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                    {mov.note ?? (mov.reference_type ? `${mov.reference_type} ${mov.reference_id ?? ""}` : "-")}
                    {mov.staff_id !== null ? ` • staff #${mov.staff_id}` : ""}
                  </p>
                </div>

                <div className="text-right">
                  <span className={`font-mono font-bold text-xs ${delta > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500"}`}>
                    {delta > 0 ? `+${delta}` : delta} {unit}
                  </span>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {new Date(mov.created_at).toLocaleString()} • on hand {mov.on_hand_after}
                  </p>
                </div>
              </div>
            );
          })}
          {historyRow && !movementsLoading && movements.length === 0 && <p className="py-4 text-slate-500 dark:text-slate-400">No movements recorded for this SKU yet.</p>}
          {movementsLoading && <div className="py-3 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />}
        </div>
        {historyRow && movementMeta && movementMeta.current_page < movementMeta.last_page && (
          <button onClick={() => void loadMovements(historyRow, movementMeta.current_page + 1)} disabled={movementsLoading} className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline disabled:opacity-50">
            Load older movements
          </button>
        )}
      </div>

      </>
      )}

      {bulkAdjusting && (
        <BulkAdjustDialog
          rows={selectedRows}
          onClose={() => setBulkAdjusting(false)}
          onDone={(summary) => {
            setBulkAdjusting(false);
            setResult(summary);
            if (summary.succeeded > 0) flash(bulkHeadline(summary));
            setSelected(summary.failures.map((f) => seen.current.get(Number(f.id))?.variant_id ?? Number(f.id)));
            reload();
          }}
        />
      )}
      {result && <BulkResultDialog summary={result} title={{ en: "Adjust selected stock", bn: "নির্বাচিত স্টক সমন্বয়" }} onClose={() => setResult(null)} />}
      {importing && (
        <ImportDialog
          title={{ en: "Import stock from CSV", bn: "সিএসভি থেকে স্টক ইমপোর্ট" }}
          hint={{ en: "Columns: sku, quantity (up to 2000 rows). Check the file first; nothing is written until you apply.", bn: "কলাম: sku, quantity (সর্বোচ্চ ২০০০ সারি)। আগে ফাইল যাচাই করুন; প্রয়োগ না করা পর্যন্ত কিছু লেখা হয় না।" }}
          template={{ filename: "inventory-import.csv", text: inventoryImportTemplate() }}
          modes={[
            { value: "set", label: { en: "Set on hand to the quantity", bn: "হাতে থাকা স্টক = পরিমাণ" }, help: { en: "A stocktake: on hand becomes exactly the quantity.", bn: "স্টক গণনা: হাতে থাকা স্টক ঠিক ওই পরিমাণ হবে।" } },
            { value: "add", label: { en: "Add the quantity", bn: "পরিমাণ যোগ করুন" }, help: { en: "A delivery: the quantity is added (it may be negative).", bn: "নতুন চালান: পরিমাণ যোগ হবে (ঋণাত্মকও হতে পারে)।" } },
          ]}
          run={async (file, mode, dryRun) => inventoryImportReport(await inventoryTools.importCsv(file, mode as InventoryImportMode, dryRun))}
          onApplied={(report) => {
            flash(`Import applied: ${report.applied} row(s) changed${report.errorRows ? `, ${report.errorRows} with errors` : ""}.`);
            reload();
          }}
          onClose={() => setImporting(false)}
        />
      )}

      {/* Dialog: receive / adjust / threshold */}
      {dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{dialogTitle}</h3>
            <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{dialog.row.sku}</p>
              <p className="text-slate-800 dark:text-slate-200">
                {dialog.row.product_name_en} {variantLabel(dialog.row) && <span className="text-slate-500">({variantLabel(dialog.row)})</span>}
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                On hand: <strong>{dialog.row.on_hand}</strong> • Reserved: <strong>{dialog.row.reserved}</strong> • Available: <strong>{dialog.row.available}</strong>
              </p>
            </div>

            <form onSubmit={submit} className="space-y-4 text-xs" noValidate>
              {dialog.kind === "adjust" && (
                <div>
                  <label className={labelClass}>Adjustment Action</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setAdjustType("add")}
                      className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                        adjustType === "add" ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm" : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Inbound (+ Add)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustType("remove")}
                      className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                        adjustType === "remove" ? "bg-amber-500 text-slate-950 shadow-sm" : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                      <span>Outbound (- Write-off)</span>
                    </button>
                  </div>
                </div>
              )}

              {dialog.kind !== "threshold" ? (
                <div>
                  <label className={labelClass}>Units Quantity</label>
                  <div className="flex items-center gap-2">
                    <input type="text" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass} aria-label="Units quantity" />
                    <div className="flex items-center gap-1 shrink-0">
                      {[10, 25, 50].map((n) => (
                        <button key={n} type="button" onClick={() => setQuantity(String(n))} className="px-2 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg font-mono font-bold text-[11px]">
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className={labelClass}>Alert when available units are at or below</label>
                  <input type="text" inputMode="numeric" value={thresholdText} onChange={(e) => setThresholdText(e.target.value)} placeholder="empty = no alert" className={inputClass} aria-label="Low-stock threshold" />
                </div>
              )}

              {dialog.kind === "receive" && (
                <>
                  <div>
                    <label className={labelClass}>Reason</label>
                    <select value={receiveReason} onChange={(e) => setReceiveReason(e.target.value as ReceiveReason)} className={`${inputClass} font-sans`}>
                      <option value="purchase">Supplier Restock Shipment</option>
                      <option value="opening">Opening Stock</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Note (optional)</label>
                    <input type="text" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Invoice INV-2041" className={`${inputClass} font-sans`} />
                  </div>
                </>
              )}

              {dialog.kind === "adjust" && (
                <div>
                  <label className={labelClass}>Audit Log Reason</label>
                  <select value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} className={`${inputClass} font-sans`}>
                    {ADJUST_REASONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </div>
              )}

              {fieldError && <p role="alert" className="text-[11px] font-medium text-red-500">{fieldError}</p>}

              <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setDialog(null)} className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold rounded-xl transition shadow-sm active:scale-95 disabled:opacity-60"
                >
                  {saving ? "Saving..." : dialog.kind === "receive" ? "Receive Stock" : dialog.kind === "adjust" ? "Apply Stock Update" : "Save Alert Level"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
