"use client";

import React from "react";
import { Check } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import { orderStageIndex, statusLabel, statusTone, STATUS_BADGE_CLASS, type OrderDetail } from "@/lib/api";

interface OrderProgressStepperProps {
  order: OrderDetail;
}

/** Stage text only. Which stage is current comes from the API's `display_status` (orderStageIndex). */
const STAGES: { key: string; labelEn: string; labelBn: string; descEn: string; descBn: string }[] = [
  { key: "Pending Confirmation", labelEn: "Order Placed", labelBn: "অর্ডার গ্রহণ", descEn: "Received by system", descBn: "অর্ডারটি সফলভাবে গৃহীত হয়েছে" },
  { key: "Confirmed", labelEn: "Verified & Confirmed", labelBn: "অর্ডার নিশ্চিত", descEn: "Payment or phone verified", descBn: "পেমেন্ট অথবা ফোন যাচাই সম্পন্ন" },
  { key: "Processing", labelEn: "Warehouse Packing", labelBn: "প্যাকিং চলছে", descEn: "Quality check and packaged", descBn: "মান যাচাই ও প্যাকেজিং সম্পন্ন" },
  { key: "Shipped", labelEn: "Handed to Courier", labelBn: "কুরিয়ারে হস্তান্তর", descEn: "In transit with rider", descBn: "কুরিয়ারের মাধ্যমে পাঠানো হয়েছে" },
  { key: "Delivered", labelEn: "Delivered & Signed", labelBn: "ডেলিভারি সম্পন্ন", descEn: "Delivered to customer", descBn: "গ্রাহকের নিকট সফল ডেলিভারি" },
];

export function OrderProgressStepper({ order }: OrderProgressStepperProps) {
  const { language } = useLocale();

  const currentStageIndex = orderStageIndex(order.display_status);
  const isCancelled = order.display_status === "Cancelled";
  const isReturned = order.display_status === "Returned";

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-subtle space-y-6 transition-colors">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <span className="text-xs font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {language === "bn" ? "অর্ডার নম্বর" : "Order Reference"}
          </span>
          <h3 className="text-xl font-black text-slate-900 dark:text-white font-mono">
            {order.order_number}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{language === "bn" ? "অবস্থা:" : "Status:"}</span>
          <span className={`text-xs font-extrabold px-3 py-1 rounded-full ${STATUS_BADGE_CLASS[statusTone(order.display_status)]}`} data-testid="order-display-status">
            {statusLabel(order.display_status, language)}
          </span>
        </div>
      </div>

      {isCancelled ? (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/80 text-red-800 dark:text-red-300 p-4 rounded-xl text-xs font-semibold">
          {language === "bn"
            ? "এই অর্ডারটি বাতিল করা হয়েছে।"
            : "This order has been cancelled."}
          {order.cancel_reason ? ` ${language === "bn" ? "কারণ:" : "Reason:"} ${order.cancel_reason}` : ""}
        </div>
      ) : isReturned ? (
        <div className="bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/80 text-purple-800 dark:text-purple-300 p-4 rounded-xl text-xs font-semibold" data-testid="order-returned">
          {language === "bn"
            ? "পার্সেলটি ডেলিভারি না হয়ে আমাদের কাছে ফেরত এসেছে। সহায়তার জন্য আমাদের সাথে যোগাযোগ করুন।"
            : "The parcel could not be delivered and has come back to us. Please contact us if you would like it sent again."}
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

      {/* Timeline Milestones Log */}
      {order.timeline.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            {language === "bn" ? "অর্ডারের ইতিহাস" : "Activity History"}
          </h4>
          <div className="space-y-2">
            {order.timeline.map((entry, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 dark:text-white">{statusLabel(entry.display_status, language)}</span>
                    <span className="text-slate-400 dark:text-slate-500 text-[11px] font-mono">{formatDate(entry.occurred_at, language)}</span>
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
