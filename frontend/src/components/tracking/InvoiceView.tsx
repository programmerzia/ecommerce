"use client";

import React from "react";
import { Printer } from "lucide-react";
import { formatDate } from "@/lib/formatters";
import { formatMoney, orderItemName, orderItemVariant, localPhone, paymentMethodLabel, paymentStatusLabel, placeName, vatLine, type OrderDetail } from "@/lib/api";
import { useLocale } from "@/context/LocaleContext";
import { useStoreInfo } from "@/context/StoreSettingsContext";
import { StoreLogo } from "@/components/layout/StoreLogo";

interface InvoiceViewProps {
  order: OrderDetail;
}

export function InvoiceView({ order }: InvoiceViewProps) {
  const { language } = useLocale();
  const store = useStoreInfo();

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-subtle space-y-8 print:p-0 print:border-none print:shadow-none print:bg-white print:text-black transition-colors">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800 print:border-slate-300">
        <div>
          <div className="flex items-center gap-2">
            <StoreLogo size="sm" />
            <span className="font-extrabold text-2xl text-slate-900 dark:text-white print:text-black tracking-tight">{store.name}</span>
          </div>
          {store.vatBin && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1" data-testid="invoice-vat-bin">VAT BIN: {store.vatBin}</p>}
          {(store.address || store.phone) && <p className="text-xs text-slate-500 dark:text-slate-400">{[store.address, store.phone].filter(Boolean).join(" · ")}</p>}
        </div>

        <div className="sm:text-right space-y-1">
          <span className="inline-block bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 print:bg-slate-100 text-xs font-mono font-bold px-3 py-1 rounded-md uppercase">
            Official Invoice
          </span>
          <p className="text-base font-black text-slate-900 dark:text-white print:text-black font-mono">{order.order_number}</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 font-mono">Date: {formatDate(order.placed_at, language)}</p>
        </div>
      </div>

      {/* Bill To & Ship To Information */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-600 dark:text-slate-400">
        <div>
          <h4 className="font-bold text-slate-900 dark:text-white print:text-black uppercase tracking-wider mb-1.5">Billed & Shipped To:</h4>
          <p className="font-bold text-slate-900 dark:text-white print:text-black text-sm">{order.customer.name}</p>
          <p className="font-mono mt-0.5">Phone: {localPhone(order.customer.phone)}</p>
          {order.customer.email && <p>{order.customer.email}</p>}
          <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">
            {order.address.address_line}, {placeName(order.address.upazila, language)}, {placeName(order.address.district, language)}, {placeName(order.address.division, language)}
          </p>
        </div>

        <div className="sm:text-right space-y-1">
          <h4 className="font-bold text-slate-900 dark:text-white print:text-black uppercase tracking-wider mb-1.5">Payment Details:</h4>
          <p>
            Method: <strong className="text-slate-900 dark:text-white">{paymentMethodLabel(order.payment_method, language)}</strong>
          </p>
          <p>
            Status: <strong className="text-emerald-700 dark:text-emerald-400">{paymentStatusLabel(order.payment_status, language)}</strong>
          </p>
          <p>
            Delivery Zone: <strong className="text-slate-900 dark:text-white capitalize">{order.delivery_zone_code.replace(/_/g, " ")}</strong>
          </p>
        </div>
      </div>

      {/* Items Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold uppercase text-[11px]">
              <th className="py-2.5 px-3">Item Description</th>
              <th className="py-2.5 px-3 font-mono">SKU</th>
              <th className="py-2.5 px-3 text-right">Unit Price</th>
              <th className="py-2.5 px-3 text-center">Qty</th>
              <th className="py-2.5 px-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="py-3 px-3">
                  <p className="font-bold text-slate-900 dark:text-white print:text-black">{orderItemName(item, language)}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{orderItemVariant(item, language)}</p>
                </td>
                <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">{item.sku}</td>
                <td className="py-3 px-3 text-right font-mono text-slate-800 dark:text-slate-200">{formatMoney(item.unit_price, language)}</td>
                <td className="py-3 px-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200">{item.quantity}</td>
                <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white print:text-black">{formatMoney(item.line_total, language)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Financial Calculations Total */}
      <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="w-full sm:w-72 space-y-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex justify-between">
            <span>Subtotal:</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">{formatMoney(order.subtotal, language)}</span>
          </div>
          {order.discount_total.amount > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
              <span>Discount ({order.coupon_code || "Coupon"}):</span>
              <span className="font-mono font-bold">-{formatMoney(order.discount_total, language)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Delivery Fee:</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">{formatMoney(order.delivery_charge, language)}</span>
          </div>
          {(() => {
            const vat = vatLine(order, language);
            return vat ? (
              <div className={`flex justify-between ${vat.added ? "" : "text-[11px]"}`} data-testid="invoice-vat">
                <span>{vat.label}:</span>
                <span className={`font-mono ${vat.added ? "font-bold text-slate-900 dark:text-white" : ""}`}>{formatMoney(vat.amount, language)}</span>
              </div>
            ) : null;
          })()}
          <div className="flex justify-between text-base font-black text-slate-950 dark:text-white border-t border-slate-200 dark:border-slate-800 pt-2">
            <span>Grand Total (BDT):</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">{formatMoney(order.grand_total, language)}</span>
          </div>
        </div>
      </div>

      {/* Action Bar (Hidden in print mode) */}
      <div className="flex items-center justify-between pt-6 border-t border-slate-100 dark:border-slate-800 print:hidden">
        <span className="text-xs text-slate-400 dark:text-slate-500">
          * This is an automated computerized tax invoice.
        </span>

        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-sm"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save as PDF</span>
        </button>
      </div>
    </div>
  );
}
