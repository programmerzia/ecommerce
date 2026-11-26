"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Search,
  Filter,
  Truck,
  PhoneCall,
  CheckCircle2,
  Clock,
  Package,
  XCircle,
  ExternalLink,
  ChevronDown,
  RotateCcw,
  AlertCircle,
  Copy,
  Printer,
  Check,
  MapPin
} from "lucide-react";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";
import { formatPrice, formatDate } from "@/lib/formatters";
import { Order, OrderStatus } from "@/types";
import { CourierBookingModal } from "@/components/admin/CourierBookingModal";
import { InvoiceView } from "@/components/tracking/InvoiceView";
import { useStaff } from "@/context/StaffContext";

export default function AdminOrdersPage() {
  const { can } = useStaff();
  const { orders, updateOrderStatus } = useOrders();
  const { language } = useLocale();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [zoneFilter, setZoneFilter] = useState<string>("all");
  const [selectedOrderForCourier, setSelectedOrderForCourier] = useState<Order | null>(null);
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Copy customer phone helper
  const handleCopyPhone = (phone: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(phone);
    setCopiedPhone(phone);
    setToastMessage(`Copied +880 ${phone} to clipboard`);
    setTimeout(() => {
      setCopiedPhone(null);
      setToastMessage(null);
    }, 2000);
  };

  // Filter orders
  const filteredOrders = orders.filter((order) => {
    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNum = order.orderNumber.toLowerCase().includes(q);
      const matchPhone = order.customerPhone.includes(q);
      const matchName = order.customerName.toLowerCase().includes(q);
      const matchItem = order.items.some((i) => i.nameEn.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q));
      if (!matchNum && !matchPhone && !matchName && !matchItem) return false;
    }

    // Status filter
    if (statusFilter !== "all") {
      if (statusFilter === "pending") {
        if (order.orderStatus !== "Pending Confirmation" && order.orderStatus !== "Pending Payment") return false;
      } else if (order.orderStatus !== statusFilter) {
        return false;
      }
    }

    // Zone filter
    if (zoneFilter !== "all") {
      if (order.address.deliveryZone !== zoneFilter) return false;
    }

    return true;
  });

  const pendingCodCount = orders.filter(
    (o) => o.orderStatus === "Pending Confirmation" || o.orderStatus === "Pending Payment"
  ).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Title & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Fulfillment Management
          </span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
            12-State Order Pipeline
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monitor, verify COD calls, assign 64-district couriers, and track returns
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Total in Pipeline:</span>
          <span className="font-mono font-bold text-slate-900 dark:text-white bg-slate-200 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
            {orders.length}
          </span>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-subtle transition-colors">
        {/* Status Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: "all", label: `All Orders (${orders.length})` },
            { id: "pending", label: `Pending Call (${pendingCodCount})` },
            { id: "Confirmed", label: "Confirmed" },
            { id: "Processing", label: "Packing" },
            { id: "Shipped", label: "Shipped" },
            { id: "Delivered", label: "Delivered" },
            { id: "Return Requested", label: "Returns" },
            { id: "Cancelled", label: "Cancelled" },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                  isActive
                    ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm"
                    : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Zone Selector & Search Input */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="w-full sm:w-auto bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-white px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Delivery Zones</option>
            <option value="inside_dhaka">Inside Dhaka (৳60)</option>
            <option value="outside_dhaka">Outside Dhaka (৳120)</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Order #, Phone, Name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Orders Data Table */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3 shadow-subtle">
          <Package className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No matching orders found</p>
          <p className="text-xs text-slate-500">Try adjusting your status filter or search keywords.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const isPendingCod = order.orderStatus === "Pending Confirmation";
            const isProcessing = order.orderStatus === "Processing";
            const isConfirmed = order.orderStatus === "Confirmed";
            const isShipped = order.orderStatus === "Shipped" || order.orderStatus === "Out for Delivery";
            const isReturnReq = order.orderStatus === "Return Requested";

            return (
              <div
                key={order.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition shadow-subtle"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono font-black text-slate-900 dark:text-white text-sm">
                      #{order.orderNumber}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(order.createdAt, "en")}
                    </span>

                    {/* Status Badge */}
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        order.orderStatus === "Delivered"
                          ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                          : order.orderStatus === "Shipped" || order.orderStatus === "Out for Delivery"
                          ? "bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30"
                          : order.orderStatus === "Cancelled"
                          ? "bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/30"
                          : order.orderStatus === "Return Requested" || order.orderStatus === "Returned"
                          ? "bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30"
                          : "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                      }`}
                    >
                      {order.orderStatus}
                    </span>

                    {/* Payment Badge */}
                    <span className="text-[10px] uppercase font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                      {order.paymentMethod} ({order.paymentStatus})
                    </span>
                  </div>

                  {/* Right Side Amount & Invoice Preview */}
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      onClick={() => setSelectedOrderForInvoice(order)}
                      className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white font-bold inline-flex items-center gap-1"
                      title="View Computerized Tax Invoice"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Invoice</span>
                    </button>

                    <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200 dark:border-slate-800">
                      <span className="text-slate-500 dark:text-slate-400">Total:</span>
                      <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                        {formatPrice(order.grandTotal, "en")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Body: Customer Details, Items, and Courier status */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Customer & Destination */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                      Customer & Destination
                    </span>
                    <p className="font-bold text-slate-900 dark:text-white">{order.customerName}</p>

                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${order.customerPhone}`}
                        className="font-mono text-emerald-600 dark:text-emerald-400 hover:underline font-bold inline-flex items-center gap-1"
                        title="Click to call customer"
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>{order.customerPhone}</span>
                      </a>
                      <button
                        onClick={(e) => handleCopyPhone(order.customerPhone, e)}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded"
                        title="Copy Phone Number"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>

                    <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-tight">
                      {order.address.streetAddress}, {order.address.upazila}, {order.address.district}
                    </p>
                    <span className="inline-block mt-1 text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded">
                      {order.address.deliveryZone === "inside_dhaka" ? "Dhaka City (৳60)" : "Outside Dhaka (৳120)"}
                    </span>
                  </div>

                  {/* Items Breakdown */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                      Consignment Items ({order.items.length})
                    </span>
                    <div className="space-y-1">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-start justify-between text-[11px]">
                          <span className="text-slate-700 dark:text-slate-300 line-clamp-1">{item.nameEn}</span>
                          <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0 ml-2">x{item.quantity}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Consignment Courier Info */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                      Logistics Dispatch
                    </span>
                    {order.courierName ? (
                      <div className="bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-900 dark:text-white">{order.courierName}</span>
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{order.courierConsignmentId}</span>
                        </div>
                        {order.courierTrackingUrl && (
                          <a
                            href={order.courierTrackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-semibold"
                          >
                            <span>Open Courier Log</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">No courier consignment assigned yet.</p>
                    )}
                  </div>
                </div>

                {/* Action Buttons Row */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                  {/* Public Tracking link preview */}
                  <Link
                    href={`/track-order?order=${order.orderNumber}&phone=${order.customerPhone}`}
                    className="text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1 font-bold text-[11px]"
                  >
                    <span>View Customer Tracking View</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>

                  {/* State transition triggers */}
                  <div className="flex items-center gap-2">
                    {/* If Pending Confirmation: Tele-verification */}
                    {isPendingCod && (
                      <>
                        {can("orders.manage") && (
<button
                          onClick={() => {
                            updateOrderStatus(
                              order.id,
                              "Confirmed",
                              "Customer phone call confirmed delivery address."
                            );
                            setToastMessage(`Order #${order.orderNumber} confirmed.`);
                            setTimeout(() => setToastMessage(null), 2000);
                          }}
                          className="bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm active:scale-95"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Verify Phone & Confirm</span>
                        </button>
)}

                        {can("orders.cancel") && (
<button
                          onClick={() => {
                            updateOrderStatus(order.id, "Cancelled", "Customer cancelled upon phone call.");
                            setToastMessage(`Order #${order.orderNumber} cancelled.`);
                            setTimeout(() => setToastMessage(null), 2000);
                          }}
                          className="bg-red-50 dark:bg-red-500/20 hover:bg-red-100 dark:hover:bg-red-500/30 text-red-700 dark:text-red-300 font-bold px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 transition"
                        >
                          Cancel
                        </button>
)}
                      </>
                    )}

                    {/* If Confirmed: Send to Warehouse Packing */}
                    {isConfirmed && can("orders.manage") && (
<button
                        onClick={() => {
                          updateOrderStatus(
                            order.id,
                            "Processing",
                            "Sent to warehouse packing queue."
                          );
                          setToastMessage(`Order #${order.orderNumber} moved to warehouse packing.`);
                          setTimeout(() => setToastMessage(null), 2000);
                        }}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm active:scale-95"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>Send to Packing</span>
                      </button>
                    )}

                    {/* If Processing: Book Courier Consignment */}
                    {isProcessing && can("shipments.manage") && (
<button
                        onClick={() => setSelectedOrderForCourier(order)}
                        className="bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm active:scale-95"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Book Courier Consignment</span>
                      </button>
                    )}

                    {/* If Shipped: Mark Delivered */}
                    {isShipped && can("shipments.manage") && (
<button
                        onClick={() => {
                          updateOrderStatus(
                            order.id,
                            "Delivered",
                            "Parcel marked delivered with signed POD."
                          );
                          setToastMessage(`Order #${order.orderNumber} marked as delivered.`);
                          setTimeout(() => setToastMessage(null), 2000);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm active:scale-95"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Delivered</span>
                      </button>
                    )}

                    {/* If Return Requested */}
                    {isReturnReq && (
                      <>
                        {can("returns.manage") && (
<button
                          onClick={() => {
                            updateOrderStatus(
                              order.id,
                              "Returned",
                              "Reverse pickup inspected and accepted in warehouse."
                            );
                            setToastMessage(`Return for #${order.orderNumber} accepted.`);
                            setTimeout(() => setToastMessage(null), 2000);
                          }}
                          className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Accept Return</span>
                        </button>
)}

                        {can("payments.refund") && (
<button
                          onClick={() => {
                            updateOrderStatus(
                              order.id,
                              "Refunded",
                              "Refund disbursed via bKash / bank transfer."
                            );
                            setToastMessage(`Refund for #${order.orderNumber} disbursed.`);
                            setTimeout(() => setToastMessage(null), 2000);
                          }}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg transition"
                        >
                          Disburse Refund
                        </button>
)}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Courier Booking Modal */}
      {selectedOrderForCourier && (
        <CourierBookingModal
          order={selectedOrderForCourier}
          isOpen={!!selectedOrderForCourier}
          onClose={() => setSelectedOrderForCourier(null)}
        />
      )}

      {/* Invoice Modal Overlay */}
      {selectedOrderForInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Tax Invoice & Packing Slip</h3>
              <button
                onClick={() => setSelectedOrderForInvoice(null)}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white font-bold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg transition"
              >
                Close
              </button>
            </div>

            <InvoiceView order={selectedOrderForInvoice} />
          </div>
        </div>
      )}
    </div>
  );
}
