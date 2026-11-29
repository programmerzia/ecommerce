"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { formatMoney } from "@/lib/api/money";
import { localized } from "@/lib/api/catalog";
import { locations, type DeliveryZone } from "@/lib/api/locations";
import { toBengaliNumber } from "@/lib/formatters";

let zonesCache: DeliveryZone[] | null = null;

/** The days a zone takes: "1-2 days" / "১-২ দিন"; one number when min and max are equal. */
export function etaText(zone: Pick<DeliveryZone, "eta_days">, language: "en" | "bn"): string {
  const { min, max } = zone.eta_days;
  const range = min === max ? `${min}` : `${min}-${max}`;
  return language === "bn" ? `${toBengaliNumber(range)} দিন` : `${range} day${max === 1 ? "" : "s"}`;
}

/**
 * Header pill: what delivery costs, from the active delivery zones (`GET /delivery/zones`: fee and ETA per zone, the same numbers
 * checkout charges). Read-only; the exact fee for an address is shown in checkout. Hidden when the zones cannot be read.
 */
export function DeliveryZonesMenu() {
  const { language } = useLocale();
  const settings = useStoreSettings();
  const bn = language === "bn";
  const [zones, setZones] = useState<DeliveryZone[]>(zonesCache ?? []);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (zonesCache) return;
    let cancelled = false;
    locations
      .zones()
      .then((z) => {
        zonesCache = z;
        if (!cancelled) setZones(z);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const outside = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);

  if (zones.length === 0) return null;
  const cheapest = zones.reduce((a, b) => (b.base_fee.amount < a.base_fee.amount ? b : a));
  const threshold = settings.free_delivery_threshold;

  return (
    <div ref={box} className="relative hidden xl:block">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition text-left" data-testid="delivery-zones-button">
        <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <div className="leading-tight">
          <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">{bn ? "ডেলিভারি চার্জ" : "Delivery"}</span>
          <span className="flex items-center gap-1 text-xs font-extrabold text-slate-900 dark:text-white">
            {bn ? "শুরু" : "From"} {formatMoney(cheapest.base_fee, language)}
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </span>
        </div>
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-floating border border-slate-200 dark:border-slate-800 overflow-hidden z-50 animate-in fade-in duration-150">
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-white">{bn ? "এলাকা অনুযায়ী ডেলিভারি" : "Delivery by area"}</div>
          <ul className="p-1.5 divide-y divide-slate-100 dark:divide-slate-800/60">
            {zones.map((z) => (
              <li key={z.id} className="flex items-center justify-between px-3 py-2 text-xs">
                <span>
                  <span className="block font-bold text-slate-800 dark:text-slate-200">{localized(z, language)}</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">{etaText(z, language)}</span>
                </span>
                <span className="font-mono font-extrabold text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">{formatMoney(z.base_fee, language)}</span>
              </li>
            ))}
          </ul>
          {threshold.amount > 0 && (
            <p className="px-3.5 py-2 text-[11px] text-emerald-700 dark:text-emerald-400 border-t border-slate-100 dark:border-slate-800">
              {bn ? `${formatMoney(threshold, language)} বা তার বেশি অর্ডারে ফ্রি ডেলিভারি` : `Free delivery on orders of ${formatMoney(threshold, language)} or more`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
