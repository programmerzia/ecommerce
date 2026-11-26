"use client";

import React, { useState, useEffect } from "react";
import {
  Boxes,
  AlertTriangle,
  Search,
  Plus,
  Minus,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowUpDown,
  Check,
  ShieldAlert,
  Download
} from "lucide-react";
import { cardToProduct } from "@/lib/api/catalog";
import { useProducts } from "@/lib/use-catalog";
import { useToast } from "@/components/common/ToastProvider";
import { formatPrice } from "@/lib/formatters";

interface StockMovement {
  id: string;
  sku: string;
  productName: string;
  adjustment: number;
  reason: string;
  timestamp: string;
  newStock: number;
}
import { useStaff } from "@/context/StaffContext";

const ADMIN_LOOKUP_QUERY = { brands: [], attrs: {}, perPage: 100 };

export default function AdminInventoryPage() {
  const { can } = useStaff();
  // Until INV-01 / FE-11 this lists the catalogue's priced variants from the API (stock figures are not known to it)
  const catalogue = useProducts(ADMIN_LOOKUP_QUERY, "admin-inventory");
  const toast = useToast();
  const initialVariants = (catalogue.data?.items ?? []).map(cardToProduct).flatMap((p) =>
    p.variants.map((v) => ({
      ...v,
      productId: p.id,
      productNameEn: p.nameEn,
      productNameBn: p.nameBn,
      brand: p.brand,
      category: p.categoryEn,
    }))
  );

  const [inventory, setInventory] = useState<typeof initialVariants>([]);
  useEffect(() => {
    if (catalogue.data) setInventory(initialVariants);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogue.data]);
  useEffect(() => {
    if (catalogue.error) toast.error(catalogue.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogue.error]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<(typeof initialVariants)[0] | null>(null);
  const [adjustAmount, setAdjustAmount] = useState<number>(10);
  const [adjustType, setAdjustType] = useState<"add" | "remove">("add");
  const [adjustReason, setAdjustReason] = useState<string>("Supplier Restock Shipment");
  const [movements, setMovements] = useState<StockMovement[]>([
    {
      id: "mov-1",
      sku: "SM-S928-TITAN-GRAY-256",
      productName: "Samsung Galaxy S24 Ultra",
      adjustment: 15,
      reason: "Official Brand Distributor Shipment",
      timestamp: "Today, 10:30 AM",
      newStock: 8,
    },
    {
      id: "mov-2",
      sku: "SONY-XM5-SLV",
      productName: "Sony WH-1000XM5 ANC",
      adjustment: -1,
      reason: "Order Fulfillment #ORD-94821",
      timestamp: "Today, 09:15 AM",
      newStock: 5,
    },
    {
      id: "mov-3",
      sku: "DJI-MINI4-RC2",
      productName: "DJI Mini 4 Pro Drone",
      adjustment: -1,
      reason: "Order Fulfillment #ORD-83920",
      timestamp: "Yesterday, 04:20 PM",
      newStock: 2,
    },
  ]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filter inventory
  const filteredInventory = inventory.filter((item) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchSku = item.sku.toLowerCase().includes(q);
      const matchName = item.productNameEn.toLowerCase().includes(q);
      if (!matchSku && !matchName) return false;
    }
    if (showLowStockOnly) {
      return item.stock <= 5;
    }
    return true;
  });

  const totalSkus = inventory.length;
  const totalStockUnits = inventory.reduce((sum, item) => sum + item.stock, 0);
  const lowStockCount = inventory.filter((item) => item.stock > 0 && item.stock <= 5).length;
  const outOfStockCount = inventory.filter((item) => item.stock === 0).length;

  const handleAdjustStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVariant) return;

    const delta = adjustType === "add" ? adjustAmount : -adjustAmount;
    const updatedStock = Math.max(0, selectedVariant.stock + delta);

    setInventory((prev) =>
      prev.map((item) =>
        item.sku === selectedVariant.sku ? { ...item, stock: updatedStock } : item
      )
    );

    const newLog: StockMovement = {
      id: `mov-${Date.now()}`,
      sku: selectedVariant.sku,
      productName: selectedVariant.productNameEn,
      adjustment: delta,
      reason: adjustReason,
      timestamp: "Just now",
      newStock: updatedStock,
    };

    setMovements((prev) => [newLog, ...prev]);
    setToastMessage(`Stock for ${selectedVariant.sku} updated to ${updatedStock} units.`);
    setSelectedVariant(null);
    setTimeout(() => setToastMessage(null), 2500);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Inventory & Warehousing
          </span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
            SKU Stock Control
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monitor real-time warehouse inventory, stock reserves, and low-inventory warnings
          </p>
        </div>

        <button
          onClick={() => {
            setToastMessage("Inventory CSV exported.");
            setTimeout(() => setToastMessage(null), 2000);
          }}
          className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs px-3.5 py-2.5 rounded-xl transition shadow-subtle"
        >
          <Download className="w-4 h-4 text-slate-400" />
          <span>Export Stock Log</span>
        </button>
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
          <p className="text-xl font-black text-slate-900 dark:text-white font-mono mt-1">{totalSkus}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Total Warehouse Units</p>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">{totalStockUnits}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Low Stock Alerts (≤ 5)</p>
          <p className="text-xl font-black text-amber-500 font-mono mt-1">{lowStockCount}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Out of Stock</p>
          <p className="text-xl font-black text-red-500 font-mono mt-1">{outOfStockCount}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-subtle transition-colors">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLowStockOnly(!showLowStockOnly)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              showLowStockOnly
                ? "bg-amber-500 text-slate-950 font-extrabold shadow-sm"
                : "bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Show Low Stock Alerts Only ({lowStockCount})</span>
          </button>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search SKU code or Product..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
                <th className="py-3.5 px-4">Selling Price</th>
                <th className="py-3.5 px-4">Current Stock</th>
                <th className="py-3.5 px-4">Health Status</th>
                <th className="py-3.5 px-4 text-right">Adjust Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredInventory.map((item) => {
                const isLow = item.stock > 0 && item.stock <= 5;
                const isOut = item.stock === 0;

                return (
                  <tr key={item.sku} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white text-xs">
                      {item.sku}
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900 dark:text-white line-clamp-1">{item.productNameEn}</p>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                        {[item.color, item.size, item.storage].filter(Boolean).join(" • ")}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                      {formatPrice(item.sellingPrice, "en")}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-mono text-base font-black text-slate-900 dark:text-white">
                        {item.stock}
                      </span>{" "}
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">units</span>
                    </td>

                    <td className="py-3.5 px-4">
                      {isOut ? (
                        <span className="bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/30 px-2 py-0.5 rounded-full text-[10px] font-bold">
                          Out of Stock
                        </span>
                      ) : isLow ? (
                        <span className="bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 rounded-full text-[10px] font-bold animate-pulse">
                          Low Stock (≤ 5)
                        </span>
                      ) : (
                        <span className="bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 rounded-full text-[10px] font-bold">
                          Optimal Stock
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {can("inventory.adjust") && (
<button
                        onClick={() => setSelectedVariant(item)}
                        className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1 shadow-subtle"
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Adjust</span>
                      </button>
)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Movement Audit Log */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl space-y-4 shadow-subtle transition-colors">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Stock Movement Audit Trail</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Verifiable logging of inbound & outbound stock changes</p>
          </div>
          <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">AUDIT READY</span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
          {movements.map((mov) => (
            <div key={mov.id} className="py-2.5 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{mov.sku}</span>
                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">({mov.productName})</span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">{mov.reason}</p>
              </div>

              <div className="text-right">
                <span
                  className={`font-mono font-bold text-xs ${
                    mov.adjustment > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500"
                  }`}
                >
                  {mov.adjustment > 0 ? `+${mov.adjustment}` : mov.adjustment} units
                </span>
                <p className="text-[10px] text-slate-400 font-mono">{mov.timestamp}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      {selectedVariant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Adjust Warehouse Inventory</h3>
            <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{selectedVariant.sku}</p>
              <p className="text-slate-800 dark:text-slate-200">{selectedVariant.productNameEn}</p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                Current Stock: <strong>{selectedVariant.stock}</strong> units
              </p>
            </div>

            <form onSubmit={handleAdjustStock} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Adjustment Action</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setAdjustType("add")}
                    className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                      adjustType === "add"
                        ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm"
                        : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Inbound (+ Restock)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType("remove")}
                    className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                      adjustType === "remove"
                        ? "bg-amber-500 text-slate-950 shadow-sm"
                        : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                    <span>Outbound (- Write-off)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Units Quantity</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                    required
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setAdjustAmount(10)}
                      className="px-2 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg font-mono font-bold text-[11px]"
                    >
                      10
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustAmount(25)}
                      className="px-2 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg font-mono font-bold text-[11px]"
                    >
                      25
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustAmount(50)}
                      className="px-2 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg font-mono font-bold text-[11px]"
                    >
                      50
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Audit Log Reason</label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option>Supplier Restock Shipment</option>
                  <option>Damaged Unit / Transit Loss</option>
                  <option>Customer Return Inspected & Restocked</option>
                  <option>Physical Warehouse Cycle Count Correction</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedVariant(null)}
                  className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold rounded-xl transition shadow-sm active:scale-95"
                >
                  Apply Stock Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
