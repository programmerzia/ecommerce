"use client";

import React from "react";
import { ExternalLink, Truck } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import { shipmentStatusLabel, type CustomerShipment } from "@/lib/api";

/** The parcels of an order as the customer sees them: courier, consignment id, tracking link and the scan events. */
export function ShipmentsPanel({ shipments }: { shipments: CustomerShipment[] }) {
  const { language } = useLocale();
  const bn = language === "bn";
  if (shipments.length === 0) return null;

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle space-y-4 transition-colors" data-testid="order-shipments">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
        <Truck className="w-3.5 h-3.5" />
        {bn ? "কুরিয়ার ও ট্র্যাকিং" : "Courier & Tracking"}
      </h3>
      {shipments.map((s) => (
        <div key={s.id} className="space-y-3 text-xs" data-testid="shipment">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">{s.courier_name}</p>
              <p className="text-slate-500 dark:text-slate-400">
                {bn ? "কনসাইনমেন্ট নম্বর" : "Consignment"}: <span className="font-mono font-bold text-slate-700 dark:text-slate-200" data-testid="shipment-consignment">{s.consignment_id}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" data-testid="shipment-status">
                {shipmentStatusLabel(s.status, language)}
              </span>
              {s.tracking_url && (
                <a href={s.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 hover:underline" data-testid="shipment-tracking-link">
                  <span>{bn ? "কুরিয়ারে ট্র্যাক করুন" : "Track with courier"}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
          <ol className="space-y-1.5">
            {s.events.map((ev, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
                <div className="flex-1 flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-white">{shipmentStatusLabel(ev.status, language)}</span>
                  <span className="text-slate-400 dark:text-slate-500 text-[11px] font-mono">{formatDate(ev.occurred_at, language)}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
