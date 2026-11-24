"use client";

import React from "react";
import { Check, Clock, Truck, Package, CheckCircle2, ExternalLink } from "lucide-react";
import { Order, OrderStatus } from "@/types";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";

interface OrderProgressStepperProps {
  order: Order;
}

const STAGES: { key: OrderStatus; labelEn: string; labelBn: string; descEn: string; descBn: string }[] = [
  { key: "Pending Confirmation", labelEn: "Order Placed", labelBn: "অর্ডার গ্রহণ", descEn: "Received by system", descBn: "অর্ডারটি সফলভাবে গৃহীত হয়েছে" },
  { key: "Confirmed", labelEn: "Verified & Confirmed", labelBn: "অর্ডার নিশ্চিত", descEn: "Payment or phone verified", descBn: "পেমেন্ট অথবা ফোন যাচাই সম্পন্ন" },
  { key: "Processing", labelEn: "Warehouse Packing", labelBn: "প্যাকিং চলছে", descEn: "Quality check and packaged", descBn: "মান যাচাই ও প্যাকেজিং সম্পন্ন" },
  { key: "Shipped", labelEn: "Handed to Courier", labelBn: "কুরিয়ারে হস্তান্তর", descEn: "In transit with rider", descBn: "কুরিয়ারের মাধ্যমে পাঠানো হয়েছে" },
  { key: "Delivered", labelEn: "Delivered & Signed", labelBn: "ডেলিভারি সম্পন্ন", descEn: "Delivered to customer", descBn: "গ্রাহকের নিকট সফল ডেলিভারি" },
];

export function OrderProgressStepper({ order }: OrderProgressStepperProps) {
  const { language } = useLocale();

  // Determine stage index
  const getStageIndex = (status: OrderStatus): number => {
    switch (status) {
      case "Pending Payment":
      case "Pending Confirmation":
        return 0;
      case "Confirmed":
        return 1;
      case "Processing":
      case "Ready to Ship":
        return 2;
      case "Shipped":
      case "Out for Delivery":
        return 3;
      case "Delivered":
        return 4;
      default:
        return 0;
    }
  };

  const currentStageIndex = getStageIndex(order.orderStatus);
  const isCancelled = order.orderStatus === "Cancelled";

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-subtle space-y-6 transition-colors">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <span className="text-xs font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Order Reference
          </span>
          <h3 className="text-xl font-black text-slate-900 dark:text-white font-mono">
            {order.orderNumber}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Status:</span>
          <span
            className={`text-xs font-extrabold px-3 py-1 rounded-full ${
              order.orderStatus === "Delivered"
                ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                : order.orderStatus === "Shipped" || order.orderStatus === "Out for Delivery"
                ? "bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                : order.orderStatus === "Cancelled"
                ? "bg-red-100 dark:bg-red-950/80 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800"
                : "bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
            }`}
          >
            {order.orderStatus}
          </span>
        </div>
      </div>

      {isCancelled ? (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/80 text-red-800 dark:text-red-300 p-4 rounded-xl text-xs font-semibold">
          This order has been cancelled. If any online payment was completed, a refund will be processed within 3-5 business days.
        </div>
      ) : (
        /* 5-Step Stepper */
        <div className="py-2">
          <div className="relative flex flex-col md:flex-row justify-between gap-4 md:gap-0">
            {/* Connecting Bar (Desktop) */}
            <div className="hidden md:block absolute top-4 left-6 right-6 h-0.5 bg-slate-200 dark:bg-slate-800 z-0" />
            <div
              className="hidden md:block absolute top-4 left-6 h-0.5 bg-emerald-500 z-0 transition-all duration-500"
              style={{ width: `${(currentStageIndex / (STAGES.length - 1)) * 90}%` }}
            />

            {STAGES.map((stage, idx) => {
              const isCompleted = idx < currentStageIndex;
              const isCurrent = idx === currentStageIndex;
              const isPending = idx > currentStageIndex;

              return (
                <div key={stage.key} className="relative z-10 flex md:flex-col items-center gap-3.5 md:gap-2 md:text-center md:w-36">
                  {/* Step Icon */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-all ${
                      isCompleted
                        ? "bg-emerald-600 text-white shadow-sm"
                        : isCurrent
                        ? "bg-emerald-600 text-white ring-4 ring-emerald-500/20 shadow-md animate-pulse"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    {isCompleted ? <Check className="w-4 h-4" /> : idx + 1}
                  </div>

                  {/* Step Labels */}
                  <div>
                    <p
                      className={`text-xs font-bold ${
                        isCurrent
                          ? "text-emerald-700 dark:text-emerald-400"
                          : isCompleted
                          ? "text-slate-900 dark:text-white"
                          : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      {language === "bn" ? stage.labelBn : stage.labelEn}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 hidden md:block mt-0.5">
                      {language === "bn" ? stage.descBn : stage.descEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Courier Consignment Card (if assigned) */}
      {order.courierName && (
        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 rounded-lg">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-white">
                Dispatched via {order.courierName}
              </p>
              <p className="text-slate-500 dark:text-slate-400 font-mono">
                Consignment ID: <strong className="text-slate-800 dark:text-slate-200">{order.courierConsignmentId || "Assigned"}</strong>
              </p>
            </div>
          </div>

          {order.courierTrackingUrl && (
            <a
              href={order.courierTrackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-600 dark:hover:border-emerald-400 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 px-3 py-1.5 rounded-lg font-bold text-xs shadow-subtle transition"
            >
              <span>{language === "bn" ? "কুরিয়ার ট্র্যাকিং দেখুন" : "Open Courier Tracking"}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Timeline Milestones Log */}
      {order.timeline && order.timeline.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Activity History
          </h4>
          <div className="space-y-2">
            {order.timeline.map((entry, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 dark:text-white">{entry.status}</span>
                    <span className="text-slate-400 dark:text-slate-500 text-[11px] font-mono">{formatDate(entry.timestamp, language)}</span>
                  </div>
                  {entry.note && <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">{entry.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
