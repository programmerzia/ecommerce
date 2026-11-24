"use client";

import React from "react";
import { Printer, Download, CheckCircle2 } from "lucide-react";
import { Order } from "@/types";
import { formatPrice, formatDate } from "@/lib/formatters";
import { useLocale } from "@/context/LocaleContext";

interface InvoiceViewProps {
  order: Order;
}

export function InvoiceView({ order }: InvoiceViewProps) {
  const { language } = useLocale();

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
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white font-black text-lg flex items-center justify-center">
              V
            </div>
            <span className="font-extrabold text-2xl text-slate-900 dark:text-white print:text-black tracking-tight">
              VIVA<span className="text-emerald-600 dark:text-emerald-400">COM</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Vivacom Technologies Ltd · DBID: 88192039</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Gulshan-1, Dhaka-1212, Bangladesh · +880 9612-345678</p>
        </div>

        <div className="sm:text-right space-y-1">
          <span className="inline-block bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 print:bg-slate-100 text-xs font-mono font-bold px-3 py-1 rounded-md uppercase">
            Official Invoice
          </span>
          <p className="text-base font-black text-slate-900 dark:text-white print:text-black font-mono">{order.orderNumber}</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 font-mono">Date: {formatDate(order.createdAt, language)}</p>
        </div>
      </div>

      {/* Bill To & Ship To Information */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-600 dark:text-slate-400">
        <div>
          <h4 className="font-bold text-slate-900 dark:text-white print:text-black uppercase tracking-wider mb-1.5">Billed & Shipped To:</h4>
          <p className="font-bold text-slate-900 dark:text-white print:text-black text-sm">{order.customerName}</p>
          <p className="font-mono mt-0.5">Phone: +880 {order.customerPhone.replace(/^0+/, "")}</p>
          {order.customerEmail && <p>{order.customerEmail}</p>}
          <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">
            {order.address.streetAddress}, {order.address.upazila}, {order.address.district}, {order.address.division}
          </p>
        </div>

        <div className="sm:text-right space-y-1">
          <h4 className="font-bold text-slate-900 dark:text-white print:text-black uppercase tracking-wider mb-1.5">Payment Details:</h4>
          <p>
            Method: <strong className="text-slate-900 dark:text-white uppercase">{order.paymentMethod}</strong>
          </p>
          <p>
            Status: <strong className="text-emerald-700 dark:text-emerald-400 capitalize">{order.paymentStatus}</strong>
          </p>
          <p>
            Delivery Zone: <strong className="text-slate-900 dark:text-white capitalize">{order.address.deliveryZone.replace("_", " ")}</strong>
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
            {order.items.map((item, idx) => (
              <tr key={idx}>
                <td className="py-3 px-3">
                  <p className="font-bold text-slate-900 dark:text-white print:text-black">{language === "bn" ? item.nameBn : item.nameEn}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.variantLabel}</p>
                </td>
                <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">{item.sku}</td>
                <td className="py-3 px-3 text-right font-mono text-slate-800 dark:text-slate-200">{formatPrice(item.unitPrice, language)}</td>
                <td className="py-3 px-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200">{item.quantity}</td>
                <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white print:text-black">{formatPrice(item.totalPrice, language)}</td>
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
            <span className="font-mono font-bold text-slate-900 dark:text-white">{formatPrice(order.subtotal, language)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
              <span>Discount ({order.couponCode || "Coupon"}):</span>
              <span className="font-mono font-bold">-{formatPrice(order.discount, language)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Delivery Fee:</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">{formatPrice(order.deliveryCharge, language)}</span>
          </div>
          <div className="flex justify-between text-base font-black text-slate-950 dark:text-white border-t border-slate-200 dark:border-slate-800 pt-2">
            <span>Grand Total (BDT):</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">{formatPrice(order.grandTotal, language)}</span>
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
