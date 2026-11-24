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
  AlertCircle
} from "lucide-react";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";
import { formatPrice, formatDate } from "@/lib/formatters";
import { Order, OrderStatus } from "@/types";
import { CourierBookingModal } from "@/components/admin/CourierBookingModal";

export default function AdminOrdersPage() {
  const { orders, updateOrderStatus } = useOrders();
  const { language } = useLocale();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedOrderForCourier, setSelectedOrderForCourier] = useState<Order | null>(null);

  // Filter orders
  const filteredOrders = orders.filter((order) => {
    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNum = order.orderNumber.toLowerCase().includes(q);
      const matchPhone = order.customerPhone.includes(q);
      const matchName = order.customerName.toLowerCase().includes(q);
      if (!matchNum && !matchPhone && !matchName) return false;
    }

    // Status filter
    if (statusFilter !== "all") {
      if (statusFilter === "pending") {
        return order.orderStatus === "Pending Confirmation" || order.orderStatus === "Pending Payment";
      }
      return order.orderStatus === statusFilter;
    }

    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Title & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400">
            Fulfillment Management
          </span>
          <h1 className="text-2xl font-black text-white tracking-tight mt-0.5">
            12-State Order Pipeline
          </h1>
          <p className="text-xs text-slate-400">
            Monitor, verify COD calls, assign 64-district couriers, and track returns
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Total in Pipeline:</span>
          <span className="font-mono font-bold text-white bg-slate-800 px-2.5 py-1 rounded-lg">
            {orders.length}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Status Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: "all", label: "All Orders" },
            { id: "pending", label: "Pending Phone Call" },
            { id: "Confirmed", label: "Confirmed" },
            { id: "Processing", label: "Warehouse Packing" },
            { id: "Shipped", label: "Shipped" },
            { id: "Delivered", label: "Delivered" },
            { id: "Return Requested", label: "Return Requests" },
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
                    ? "bg-emerald-500 text-slate-950 shadow-sm"
                    : "bg-slate-950/60 text-slate-400 hover:text-white hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search Order #, Phone, Name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Orders Data Table */}
      {filteredOrders.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-300">No matching orders found</p>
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
                className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4 hover:border-slate-700 transition"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono font-black text-white text-sm">
                      #{order.orderNumber}
                    </span>
                    <span className="text-xs text-slate-600">•</span>
                    <span className="text-xs text-slate-400">
                      {formatDate(order.createdAt, "en")}
                    </span>

                    {/* Status Badge */}
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        order.orderStatus === "Delivered"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : order.orderStatus === "Shipped" || order.orderStatus === "Out for Delivery"
                          ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                          : order.orderStatus === "Cancelled"
                          ? "bg-red-500/20 text-red-300 border border-red-500/30"
                          : order.orderStatus === "Return Requested" || order.orderStatus === "Returned"
                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                      }`}
                    >
                      {order.orderStatus}
                    </span>

                    {/* Payment Badge */}
                    <span className="text-[10px] uppercase font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded">
                      {order.paymentMethod} ({order.paymentStatus})
                    </span>
                  </div>

                  {/* Right Side Amount */}
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-slate-400">Total:</span>
                    <span className="font-mono font-black text-emerald-400 text-sm">
                      {formatPrice(order.grandTotal, "en")}
                    </span>
                  </div>
                </div>

                {/* Body: Customer Details, Items, and Courier status */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Customer & Destination */}
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500">Customer & Destination</span>
                    <p className="font-bold text-white">{order.customerName}</p>
                    <p className="font-mono text-emerald-400">{order.customerPhone}</p>
                    <p className="text-slate-400 text-[11px] leading-tight">
                      {order.address.streetAddress}, {order.address.upazila}, {order.address.district}
                    </p>
                    <span className="inline-block mt-1 text-[10px] font-medium bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                      {order.address.deliveryZone === "inside_dhaka" ? "Dhaka City (৳60)" : "Outside Dhaka (৳120)"}
                    </span>
                  </div>

                  {/* Items Breakdown */}
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500">Order Items ({order.items.length})</span>
                    <div className="space-y-1">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-start justify-between text-[11px]">
                          <span className="text-slate-300 line-clamp-1">{item.nameEn}</span>
                          <span className="font-mono text-slate-400 shrink-0 ml-2">x{item.quantity}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Consignment Courier Info */}
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500">Logistics Carrier</span>
                    {order.courierName ? (
                      <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-white">{order.courierName}</span>
                          <span className="font-mono text-emerald-400">{order.courierConsignmentId}</span>
                        </div>
                        {order.courierTrackingUrl && (
                          <a
                            href={order.courierTrackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-blue-400 hover:underline inline-flex items-center gap-1"
                          >
                            <span>Open Carrier Log</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">No courier assigned yet.</p>
                    )}
                  </div>
                </div>

                {/* Action Buttons Row */}
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                  {/* Public Tracking link preview */}
                  <Link
                    href={`/track-order?order=${order.orderNumber}&phone=${order.customerPhone}`}
                    className="text-slate-400 hover:text-white inline-flex items-center gap-1 font-bold text-[11px]"
                  >
                    <span>Customer Tracking Screen</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>

                  {/* State transition triggers */}
                  <div className="flex items-center gap-2">
                    {/* If Pending Confirmation: Tele-verification */}
                    {isPendingCod && (
                      <>
                        <button
                          onClick={() =>
                            updateOrderStatus(
                              order.id,
                              "Confirmed",
                              "Customer phone call confirmed delivery address."
                            )
                          }
                          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Verify Phone & Confirm</span>
                        </button>

                        <button
                          onClick={() =>
                            updateOrderStatus(order.id, "Cancelled", "Customer cancelled upon phone call.")
                          }
                          className="bg-red-500/20 hover:bg-red-500/30 text-red-300 font-bold px-3 py-1.5 rounded-lg border border-red-500/30 transition"
                        >
                          Cancel
                        </button>
                      </>
                    )}

                    {/* If Confirmed: Send to Warehouse Packing */}
                    {isConfirmed && (
                      <button
                        onClick={() =>
                          updateOrderStatus(
                            order.id,
                            "Processing",
                            "Sent to warehouse packing queue."
                          )
                        }
                        className="bg-blue-500 hover:bg-blue-400 text-white font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>Send to Packing</span>
                      </button>
                    )}

                    {/* If Processing: Book Courier Consignment */}
                    {isProcessing && (
                      <button
                        onClick={() => setSelectedOrderForCourier(order)}
                        className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm active:scale-95"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Book Courier Consignment</span>
                      </button>
                    )}

                    {/* If Shipped: Mark Delivered */}
                    {isShipped && (
                      <button
                        onClick={() =>
                          updateOrderStatus(
                            order.id,
                            "Delivered",
                            "Parcel marked delivered with signed POD."
                          )
                        }
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Delivered</span>
                      </button>
                    )}

                    {/* If Return Requested */}
                    {isReturnReq && (
                      <>
                        <button
                          onClick={() =>
                            updateOrderStatus(
                              order.id,
                              "Returned",
                              "Reverse pickup inspected and accepted in warehouse."
                            )
                          }
                          className="bg-purple-500 hover:bg-purple-400 text-white font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Accept Return</span>
                        </button>

                        <button
                          onClick={() =>
                            updateOrderStatus(
                              order.id,
                              "Refunded",
                              "Refund disbursed via bKash / bank transfer."
                            )
                          }
                          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg transition"
                        >
                          Disburse Refund
                        </button>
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
    </div>
  );
}
