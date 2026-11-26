"use client";

import React, { useState } from "react";
import {
  Tag,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Calendar,
  Percent,
  Truck,
  DollarSign,
  Check,
  Trash2,
  Copy
} from "lucide-react";
import { MOCK_COUPONS } from "@/data/mock-products";
import { formatPrice } from "@/lib/formatters";
import { Coupon } from "@/types";
import { useStaff } from "@/context/StaffContext";

export default function AdminCouponsPage() {
  const { can } = useStaff();
  const [coupons, setCoupons] = useState<Coupon[]>(MOCK_COUPONS);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New coupon form state
  const [newCode, setNewCode] = useState("");
  const [newType, setNewType] = useState<"fixed" | "percentage" | "free_shipping">("fixed");
  const [newValue, setNewValue] = useState<number>(150);
  const [newMinSpend, setNewMinSpend] = useState<number>(1000);
  const [newMaxDiscount, setNewMaxDiscount] = useState<number>(300);
  const [newExpiry, setNewExpiry] = useState("2026-12-31");
  const [newDescEn, setNewDescEn] = useState("");
  const [newDescBn, setNewDescBn] = useState("");

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setToastMessage(`Copied coupon "${code}" to clipboard!`);
    setTimeout(() => setToastMessage(null), 2000);
  };

  const handleToggleCoupon = (code: string) => {
    setCoupons((prev) =>
      prev.map((c) => (c.code === code ? { ...c, active: !c.active } : c))
    );
  };

  const handleDeleteCoupon = (code: string) => {
    setCoupons((prev) => prev.filter((c) => c.code !== code));
    setToastMessage(`Coupon ${code} removed.`);
    setTimeout(() => setToastMessage(null), 2000);
  };

  const handleCreateCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;

    const formattedCode = newCode.trim().toUpperCase().replace(/\s+/g, "");

    const newCoupon: Coupon = {
      code: formattedCode,
      type: newType,
      value: Number(newValue),
      minSpend: Number(newMinSpend),
      maxDiscount: newType === "percentage" ? Number(newMaxDiscount) : undefined,
      expiryDate: newExpiry,
      active: true,
      descriptionEn: newDescEn || `${formattedCode} discount promo`,
      descriptionBn: newDescBn || `${formattedCode} বিশেষ ছাড়`,
    };

    setCoupons((prev) => [newCoupon, ...prev]);
    setShowCreateModal(false);
    setToastMessage(`New campaign "${formattedCode}" created and activated!`);

    // Reset form
    setNewCode("");
    setNewDescEn("");
    setNewDescBn("");
    setTimeout(() => setToastMessage(null), 2500);
  };

  const filteredCoupons = coupons.filter(
    (c) =>
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.descriptionEn.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeCount = coupons.filter((c) => c.active).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Promotions & Marketing
          </span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
            Discount Campaigns & Coupons
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure promotional voucher codes, minimum purchase requirements, and discount caps
          </p>
        </div>

        {can("coupons.manage") && (
<button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Create Promo Voucher</span>
        </button>
)}
      </div>

      {/* Toast Alert */}
      {toastMessage && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Active Promo Campaigns</p>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">{activeCount} Active</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Total Redemptions</p>
          <p className="text-xl font-black text-slate-900 dark:text-white font-mono mt-1">324 Orders</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-subtle transition-colors">
          <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Savings Disbursed</p>
          <p className="text-xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">৳ 78,500</p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-subtle transition-colors">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search coupon code or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Coupons Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-subtle transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Coupon Code</th>
                <th className="py-3.5 px-4">Campaign Type</th>
                <th className="py-3.5 px-4">Discount Value</th>
                <th className="py-3.5 px-4">Spend Rule</th>
                <th className="py-3.5 px-4">Expiry Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredCoupons.map((coupon) => (
                <tr key={coupon.code} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-500/20">
                        {coupon.code}
                      </span>
                      <button
                        onClick={() => handleCopyCode(coupon.code)}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded"
                        title="Copy code"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{coupon.descriptionEn}</p>
                  </td>

                  <td className="py-3.5 px-4">
                    <span className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-300 px-2.5 py-1 rounded text-[11px] font-bold capitalize">
                      {coupon.type.replace("_", " ")}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                    {coupon.type === "fixed" && `৳${coupon.value} Flat OFF`}
                    {coupon.type === "percentage" && `${coupon.value}% OFF (Max ৳${coupon.maxDiscount})`}
                    {coupon.type === "free_shipping" && "Free Delivery (৳60/৳120)"}
                  </td>

                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                    Min Spend: <strong className="font-mono text-slate-900 dark:text-white">৳{coupon.minSpend}</strong>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {coupon.expiryDate}
                  </td>

                  <td className="py-3.5 px-4">
                    <button
                      onClick={() => handleToggleCoupon(coupon.code)}
                      disabled={!can("coupons.manage")}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition shadow-subtle ${
                        coupon.active
                          ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {coupon.active ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Active</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 text-slate-400" />
                          <span>Inactive</span>
                        </>
                      )}
                    </button>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    {can("coupons.manage") && (
<button
                      onClick={() => handleDeleteCoupon(coupon.code)}
                      className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Delete Coupon"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Coupon Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Create New Discount Voucher</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Instantly valid at storefront cart & checkout
            </p>

            <form onSubmit={handleCreateCoupon} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Coupon Promo Code *</label>
                  <input
                    type="text"
                    placeholder="e.g. SUMMER500"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono uppercase focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Discount Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="fixed">Fixed Amount (BDT ৳)</option>
                    <option value="percentage">Percentage (%)</option>
                    <option value="free_shipping">Free Shipping</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                    {newType === "percentage" ? "Percentage (%)" : "Discount Value (৳)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newValue}
                    onChange={(e) => setNewValue(Number(e.target.value))}
                    disabled={newType === "free_shipping"}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500 disabled:opacity-40"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Minimum Cart Spend (৳)</label>
                  <input
                    type="number"
                    min="0"
                    value={newMinSpend}
                    onChange={(e) => setNewMinSpend(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              {newType === "percentage" && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Max Discount Cap (৳)</label>
                  <input
                    type="number"
                    min="1"
                    value={newMaxDiscount}
                    onChange={(e) => setNewMaxDiscount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={newExpiry}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Description (English)</label>
                <input
                  type="text"
                  placeholder="e.g. ৳500 OFF on summer collection"
                  value={newDescEn}
                  onChange={(e) => setNewDescEn(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold rounded-xl transition shadow-sm active:scale-95"
                >
                  Publish Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
