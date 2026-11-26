"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Search,
  Plus,
  Minus,
  ArrowUpDown,
  Check,
  ShieldAlert,
  PackageX,
  PackagePlus,
  History,
  Gauge,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  adjustDelta,
  adminInventory,
  newIdempotencyKey,
  type AdminInventoryRow,
  type PaginationMeta,
  type ReceiveReason,
  type StockMovement,
} from "@/lib/api";

const PER_PAGE = 20;
const SEARCH_DEBOUNCE_MS = 300;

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

const MOVEMENT_LABEL: Record<StockMovement["type"], string> = {
  opening: "Opening stock",
  purchase: "Purchase received",
  reserve: "Reserved for order",
  release: "Reservation released",
  sale: "Sold",
  return: "Customer return",
  damage: "Damaged",
  adjustment: "Manual adjustment",
};

const variantLabel = (row: AdminInventoryRow): string => row.variant_label_en ?? "";

export default function AdminInventoryPage() {
  const { can } = useStaff();
  const toast = useToast();

  const [rows, setRows] = useState<AdminInventoryRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState<{ low: number; out: number } | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [outOfStockOnly, setOutOfStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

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
    adminInventory
      .list({ q: search, lowStock: lowStockOnly, outOfStock: outOfStockOnly, page, perPage: PER_PAGE })
      .then((result) => {
        if (cancelled) return;
        setRows(result.items);
        setMeta(result.meta);
      })
      .catch((e) => !cancelled && toast.error(e))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, lowStockOnly, outOfStockOnly, page, reloadKey]);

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
  }, [reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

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
      </div>

      {/* Toast Alert */}
      {toastMessage && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Total Tracked SKUs</p>
          <p className="text-xl font-black text-slate-900 dark:text-white font-mono mt-1">{lowStockOnly || outOfStockOnly || search ? "-" : (meta?.total ?? "-")}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Units On Hand (this page)</p>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">{rows.reduce((sum, r) => sum + r.on_hand, 0)}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Low Stock Alerts</p>
          <p className="text-xl font-black text-amber-500 font-mono mt-1">{counts?.low ?? "-"}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Out of Stock</p>
          <p className="text-xl font-black text-red-500 font-mono mt-1">{counts?.out ?? "-"}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-subtle transition-colors">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setLowStockOnly(!lowStockOnly);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              lowStockOnly
                ? "bg-amber-500 text-slate-950 font-extrabold shadow-sm"
                : "bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Show Low Stock Alerts Only{counts ? ` (${counts.low})` : ""}</span>
          </button>
          <button
            onClick={() => {
              setOutOfStockOnly(!outOfStockOnly);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              outOfStockOnly
                ? "bg-red-500 text-white font-extrabold shadow-sm"
                : "bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <PackageX className="w-3.5 h-3.5" />
            <span>Out of Stock Only{counts ? ` (${counts.out})` : ""}</span>
          </button>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search SKU code or Product..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-subtle transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3.5 px-4">SKU Code</th>
                <th className="py-3.5 px-4">Product & Variant</th>
                <th className="py-3.5 px-4">Current Stock</th>
                <th className="py-3.5 px-4">Alert Level</th>
                <th className="py-3.5 px-4">Health Status</th>
                <th className="py-3.5 px-4 text-right">Adjust Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80" aria-busy={loading}>
              {loading && rows.length === 0
                ? [0, 1, 2, 3].map((i) => (
                    <tr key={i}>
                      <td colSpan={6} className="py-3.5 px-4">
                        <div className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                      </td>
                    </tr>
                  ))
                : rows.map((item) => (
                    <tr key={item.variant_id} className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition ${loading ? "opacity-60" : ""}`}>
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white text-xs">{item.sku}</td>

                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 dark:text-white line-clamp-1">{item.product_name_en}</p>
                        <p className="text-slate-500 dark:text-slate-400 text-[11px]">{variantLabel(item)}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-mono text-base font-black text-slate-900 dark:text-white">{item.available}</span>{" "}
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">available</span>
                        <p className="text-[10px] text-slate-400 font-mono">
                          {item.on_hand} on hand • {item.reserved} reserved
                        </p>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {item.low_stock_threshold === null ? <span className="text-slate-400">none</span> : `≤ ${item.low_stock_threshold}`}
                      </td>

                      <td className="py-3.5 px-4">
                        {item.is_out_of_stock ? (
                          <span className="bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/30 px-2 py-0.5 rounded-full text-[10px] font-bold">Out of Stock</span>
                        ) : item.is_low_stock ? (
                          <span className="bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 rounded-full text-[10px] font-bold animate-pulse">
                            Low Stock (≤ {item.low_stock_threshold})
                          </span>
                        ) : (
                          <span className="bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 rounded-full text-[10px] font-bold">Optimal Stock</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        {can("inventory.adjust") && (
                          <>
                            <button
                              onClick={() => openDialog("receive", item)}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1 shadow-subtle"
                            >
                              <PackagePlus className="w-3.5 h-3.5" />
                              <span>Receive</span>
                            </button>
                            <button
                              onClick={() => openDialog("adjust", item)}
                              className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1 shadow-subtle"
                            >
                              <ArrowUpDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Adjust</span>
                            </button>
                            <button
                              onClick={() => openDialog("threshold", item)}
                              title="Low-stock alert level"
                              aria-label={`Alert level for ${item.sku}`}
                              className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 p-1.5 rounded-lg transition inline-flex items-center shadow-subtle"
                            >
                              <Gauge className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => openHistory(item)}
                          title="Movement history"
                          aria-label={`History of ${item.sku}`}
                          className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 p-1.5 rounded-lg transition inline-flex items-center shadow-subtle"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No stock records match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Page {meta.current_page} of {meta.last_page} • {meta.total} SKUs
            </span>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))} disabled={page >= meta.last_page || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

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
