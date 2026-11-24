"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Package,
  Search,
  ExternalLink,
  Printer,
  RotateCcw,
  Truck,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";
import { formatPrice, formatDate } from "@/lib/formatters";
import { Order, OrderStatus } from "@/types";
import { ReturnRequestModal } from "@/components/account/ReturnRequestModal";
import { InvoiceView } from "@/components/tracking/InvoiceView";

export default function AccountOrdersPage() {
  const { orders } = useOrders();
  const { language } = useLocale();

  const [activeTab, setActiveTab] = useState<"all" | "active" | "delivered" | "returns">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrderForReturn, setSelectedOrderForReturn] = useState<Order | null>(null);
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);

  // Filter orders
  const filteredOrders = orders.filter((order) => {
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNumber = order.orderNumber.toLowerCase().includes(q);
      const matchItem = order.items.some((i) => i.nameEn.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q));
      if (!matchNumber && !matchItem) return false;
    }

    // Tabs
    if (activeTab === "active") {
      return ["Pending Payment", "Pending Confirmation", "Confirmed", "Processing", "Ready to Ship", "Shipped", "Out for Delivery"].includes(
        order.orderStatus
      );
    }
    if (activeTab === "delivered") {
      return order.orderStatus === "Delivered";
    }
    if (activeTab === "returns") {
      return ["Return Requested", "Returned", "Refunded"].includes(order.orderStatus);
    }
    return true;
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 w-full py-8 flex-1 space-y-6">
        {/* Navigation Tabs Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-6">
            <Link
              href="/account"
              className="text-sm font-bold text-slate-500 hover:text-slate-900 pb-3 -mb-3.5 transition"
            >
              {language === "bn" ? "প্রোফাইল সারাংশ" : "Account Overview"}
            </Link>
            <Link
              href="/account/orders"
              className="text-sm font-extrabold text-emerald-600 border-b-2 border-emerald-600 pb-3 -mb-3.5"
            >
              {language === "bn" ? "অর্ডার হিস্ট্রি" : "Order History"}
            </Link>
            <Link
              href="/account/wishlist"
              className="text-sm font-bold text-slate-500 hover:text-slate-900 pb-3 -mb-3.5 transition"
            >
              {language === "bn" ? "উইশলিস্ট" : "Saved Wishlist"}
            </Link>
          </div>

          <Link
            href="/admin/orders"
            className="text-xs text-slate-500 hover:text-slate-900 font-bold hidden sm:inline-block"
          >
            Admin Fulfillment →
          </Link>
        </div>

        {/* Filter Controls & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Sub-status filter pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <button
              onClick={() => setActiveTab("all")}
              className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                activeTab === "all"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {language === "bn" ? "সকল অর্ডার" : "All Orders"} ({orders.length})
            </button>
            <button
              onClick={() => setActiveTab("active")}
              className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                activeTab === "active"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {language === "bn" ? "চলমান" : "In Progress"}
            </button>
            <button
              onClick={() => setActiveTab("delivered")}
              className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                activeTab === "delivered"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {language === "bn" ? "ডেলিভারড" : "Delivered"}
            </button>
            <button
              onClick={() => setActiveTab("returns")}
              className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                activeTab === "returns"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {language === "bn" ? "রিটার্ন / রিফান্ড" : "Returns & Refunds"}
            </button>
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Order ID or SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500 shadow-subtle"
            />
          </div>
        </div>

        {/* Orders List */}
        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-800 text-sm">No orders found</p>
            <p className="text-xs text-slate-500">There are no orders matching your selected filter.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const isDelivered = order.orderStatus === "Delivered";
              const isEligibleForReturn = isDelivered || order.orderStatus === "Return Requested";

              return (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-subtle space-y-4"
                >
                  {/* Order Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-black text-sm text-slate-900">
                        #{order.orderNumber}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500">
                        {formatDate(order.createdAt, language)}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          order.orderStatus === "Delivered"
                            ? "bg-emerald-100 text-emerald-800"
                            : order.orderStatus === "Shipped" || order.orderStatus === "Out for Delivery"
                            ? "bg-blue-100 text-blue-800"
                            : order.orderStatus === "Cancelled"
                            ? "bg-red-100 text-red-800"
                            : order.orderStatus === "Return Requested" || order.orderStatus === "Returned"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {order.orderStatus}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/track-order?order=${order.orderNumber}&phone=${order.customerPhone}`}
                        className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs px-3 py-1.5 rounded-lg transition"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Track</span>
                      </Link>

                      <button
                        onClick={() => setSelectedOrderForInvoice(order)}
                        className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-3 py-1.5 rounded-lg transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Invoice</span>
                      </button>

                      {/* 7-Day Return Button */}
                      <button
                        onClick={() => setSelectedOrderForReturn(order)}
                        disabled={order.orderStatus === "Return Requested" || order.orderStatus === "Returned"}
                        className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-bold transition ${
                          order.orderStatus === "Return Requested"
                            ? "bg-purple-50 text-purple-700 cursor-not-allowed"
                            : "bg-slate-50 hover:bg-amber-50 text-slate-700 hover:text-amber-700 border border-slate-200 hover:border-amber-300"
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {order.orderStatus === "Return Requested" ? "Return Requested" : "7-Day Return"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Consignment Courier Notice (if available) */}
                  {order.courierName && (
                    <div className="bg-slate-50 px-3.5 py-2 rounded-xl text-xs flex items-center justify-between text-slate-600">
                      <div className="flex items-center gap-2">
                        <Truck className="w-3.5 h-3.5 text-blue-600" />
                        <span>
                          Courier: <strong className="text-slate-800">{order.courierName}</strong>
                          {order.courierConsignmentId && ` (${order.courierConsignmentId})`}
                        </span>
                      </div>
                      {order.courierTrackingUrl && (
                        <a
                          href={order.courierTrackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-600 hover:underline font-bold inline-flex items-center gap-1 text-[11px]"
                        >
                          <span>Live Hub Log</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Order Items List */}
                  <div className="divide-y divide-slate-100">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">
                            {language === "bn" ? item.nameBn : item.nameEn}
                          </p>
                          <div className="flex items-center gap-3 text-slate-500 text-[11px] mt-0.5">
                            {item.variantLabel && <span>{item.variantLabel}</span>}
                            <span>SKU: {item.sku}</span>
                            <span>Qty: {item.quantity}</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="font-mono font-bold text-slate-900">
                            {formatPrice(item.totalPrice, language)}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {formatPrice(item.unitPrice, language)} ea.
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Order Total & Payment Summary */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="text-slate-500 text-[11px]">
                      Payment: <strong className="text-slate-800 uppercase">{order.paymentMethod}</strong> ({order.paymentStatus})
                      • Delivered to: <span className="text-slate-700">{order.address.district}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Grand Total:</span>
                      <span className="font-mono font-black text-emerald-600 text-sm">
                        {formatPrice(order.grandTotal, language)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Return Request Modal */}
        {selectedOrderForReturn && (
          <ReturnRequestModal
            order={selectedOrderForReturn}
            isOpen={!!selectedOrderForReturn}
            onClose={() => setSelectedOrderForReturn(null)}
          />
        )}

        {/* Invoice Modal Overlay */}
        {selectedOrderForInvoice && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <h3 className="font-bold text-sm text-slate-900">Customer Invoice</h3>
                <button
                  onClick={() => setSelectedOrderForInvoice(null)}
                  className="text-xs text-slate-500 hover:text-slate-800 font-bold px-2 py-1 bg-slate-100 rounded-lg"
                >
                  Close
                </button>
              </div>

              <InvoiceView order={selectedOrderForInvoice} />
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
