"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Printer, Star, XCircle } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { OrderProgressStepper } from "@/components/tracking/OrderProgressStepper";
import { InvoiceView } from "@/components/tracking/InvoiceView";
import { CancelOrderDialog } from "@/components/orders/CancelOrderDialog";
import { OrderThumb } from "@/components/orders/OrderThumb";
import { ShipmentsPanel } from "@/components/orders/ShipmentsPanel";
import { ReturnPanel } from "@/components/orders/ReturnPanel";
import type { ReturnActor } from "@/components/orders/ReturnRequestDialog";
import {
  formatMoney,
  orderItemName,
  orderItemVariant,
  localPhone,
  paymentMethodLabel,
  paymentStatusLabel,
  placeName,
  vatLine,
  type OrderDetail,
  type OrderFailure,
} from "@/lib/api";

interface OrderDetailViewProps {
  order: OrderDetail;
  /** Cancels on the server and returns the order as it now stands. Omit to hide the cancel button. */
  cancel?: (reason: string, idempotencyKey: string) => Promise<OrderDetail>;
  /** The server's answer after a cancel (or a refreshed order after a failed one). */
  onOrderChange?: (order: OrderDetail) => void;
  /** Re-read the order, e.g. after ORDER_NOT_CANCELLABLE. */
  onRefresh?: () => void;
  /** Show a "Review" button on each line once the order is delivered (signed-in customer pages only). */
  reviewable?: boolean;
  /** Who may request a return from this view: the signed-in customer, or a guest with the order number and phone. Omit to hide it. */
  returnAs?: ReturnActor;
}

/** One order as the customer sees it: stepper from `display_status` and `timeline`, address, payment, items, cancel. */
export function OrderDetailView({ order, cancel, onOrderChange, onRefresh, reviewable, returnAs }: OrderDetailViewProps) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [cancelling, setCancelling] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);

  const handleFailure = (failure: OrderFailure) => {
    if (failure.kind === "not_cancellable") onRefresh?.();
  };

  return (
    <div className="space-y-6" data-testid="order-detail">
      <OrderProgressStepper order={order} />

      <ShipmentsPanel shipments={order.shipments} />

      {returnAs && <ReturnPanel order={order} actor={returnAs} onChanged={onRefresh} />}

      {order.can_cancel && cancel && (
        <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle text-xs">
          <p className="text-slate-600 dark:text-slate-400">
            {bn ? "অর্ডারটি পাঠানোর আগে পর্যন্ত বাতিল করা যায়।" : "You can cancel this order until it is dispatched."}
          </p>
          <button
            type="button"
            onClick={() => setCancelling(true)}
            className="inline-flex items-center gap-1.5 bg-red-50 dark:bg-red-500/20 hover:bg-red-100 dark:hover:bg-red-500/30 text-red-700 dark:text-red-300 font-bold px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-500/30 transition shrink-0"
            data-testid="cancel-order"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>{bn ? "অর্ডার বাতিল" : "Cancel Order"}</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle space-y-2 transition-colors">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{bn ? "ডেলিভারি ঠিকানা" : "Delivery Destination"}</h3>
          <p className="text-xs font-bold text-slate-800 dark:text-white">{order.address.recipient_name}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {order.address.address_line}
            {order.address.landmark ? ` (${order.address.landmark})` : ""}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {placeName(order.address.upazila, language)}, {placeName(order.address.district, language)}, {placeName(order.address.division, language)}
          </p>
          <p className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 mt-2">
            {bn ? "যোগাযোগ:" : "Contact:"} {localPhone(order.address.phone)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle space-y-3 transition-colors">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{bn ? "পেমেন্ট ও বিলিং" : "Payment & Charges"}</h3>
          <div className="space-y-1.5 text-xs">
            <Row label={bn ? "পেমেন্ট মাধ্যম" : "Payment Method"} value={paymentMethodLabel(order.payment_method, language)} strong />
            <Row label={bn ? "পেমেন্ট অবস্থা" : "Payment Status"} value={paymentStatusLabel(order.payment_status, language)} accent />
            <Row label={bn ? "সাবটোটাল" : "Subtotal"} value={formatMoney(order.subtotal, language)} mono />
            {order.discount_total.amount > 0 && <Row label={`${bn ? "ডিসকাউন্ট" : "Discount"}${order.coupon_code ? ` (${order.coupon_code})` : ""}`} value={`-${formatMoney(order.discount_total, language)}`} mono />}
            <Row label={bn ? "ডেলিভারি ফি" : "Shipping Fee"} value={formatMoney(order.delivery_charge, language)} mono />
            {(() => {
              const vat = vatLine(order, language);
              return vat ? <Row label={vat.label} value={formatMoney(vat.amount, language)} mono /> : null;
            })()}
            <div className="flex justify-between text-slate-900 dark:text-white font-bold border-t border-slate-100 dark:border-slate-800 pt-1.5">
              <span>{bn ? "সর্বমোট" : "Grand Total"}</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 text-sm" data-testid="order-grand-total">{formatMoney(order.grand_total, language)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle space-y-4 transition-colors">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {bn ? "অর্ডারের পণ্যসমূহ" : "Items in this Order"} ({order.item_count})
        </h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {order.items.map((item) => (
            <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <OrderThumb url={item.thumbnail_url} alt={item.name_en} />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white">{orderItemName(item, language)}</p>
                  <div className="flex flex-wrap items-center gap-x-3 text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    {orderItemVariant(item, language) && <span>{orderItemVariant(item, language)}</span>}
                    <span>SKU: {item.sku}</span>
                    <span>{bn ? "পরিমাণ" : "Qty"}: {item.quantity}</span>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono font-bold text-slate-900 dark:text-white">{formatMoney(item.line_total, language)}</p>
                <p className="text-[10px] text-slate-400 dark:text-slate-500">{formatMoney(item.unit_price, language)} {bn ? "প্রতিটি" : "each"}</p>
                {reviewable && order.status === "completed" && (
                  <Link href={`/account/reviews?item=${item.id}`} className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline" data-testid={`review-line-${item.id}`}>
                    <Star className="w-3 h-3" /> {bn ? "রিভিউ" : "Review"}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setShowInvoice((v) => !v)}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3.5 py-2 rounded-xl transition"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{showInvoice ? (bn ? "ইনভয়েস লুকান" : "Hide Invoice") : bn ? "ইনভয়েস দেখুন" : "View Invoice"}</span>
        </button>
        {showInvoice && <InvoiceView order={order} />}
      </div>

      {cancelling && cancel && (
        <CancelOrderDialog
          orderNumber={order.order_number}
          onClose={() => setCancelling(false)}
          onFailure={handleFailure}
          onSubmit={async (reason, key) => {
            const updated = await cancel(reason, key);
            onOrderChange?.(updated);
            setCancelling(false);
          }}
        />
      )}
    </div>
  );
}

function Row({ label, value, strong, accent, mono }: { label: string; value: string; strong?: boolean; accent?: boolean; mono?: boolean }) {
  return (
    <div className="flex justify-between text-slate-600 dark:text-slate-400">
      <span>{label}</span>
      <span className={`${strong ? "font-bold text-slate-900 dark:text-white" : ""} ${accent ? "font-bold text-emerald-600 dark:text-emerald-400" : ""} ${mono ? "font-mono text-slate-900 dark:text-white" : ""}`}>{value}</span>
    </div>
  );
}
