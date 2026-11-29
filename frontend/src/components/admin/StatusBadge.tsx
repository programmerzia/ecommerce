"use client";

/**
 * StatusBadge: one colour map for every state shown in the admin.
 *
 *   <StatusBadge status="pending_confirmation" kind="order" />
 *   <StatusBadge status="paid" kind="payment" />
 *   <StatusBadge status="in_transit" kind="shipment" />
 *   <StatusBadge status="active" />            // generic: active, inactive, draft, archived, blocked, low_stock ...
 *   <StatusBadge status="Delivered" kind="display" />   // the customer-facing order label (`display_status`)
 *
 * `label` overrides the text. Unknown codes get the neutral tone and a humanised label, never an error.
 * Colours come from the existing STATUS_BADGE_CLASS tones (lib/api/orders.ts) plus a `neutral` tone.
 */

import React from "react";
import { humanizeStatus, statusLabel, statusTone, STATUS_BADGE_CLASS, type StatusTone } from "@/lib/api/orders";
import { useAdminLanguage } from "./i18n";

export type BadgeKind = "order" | "payment" | "shipment" | "display" | "generic";
export type BadgeTone = StatusTone | "neutral";

export const NEUTRAL_BADGE_CLASS = "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700";

const TONES: Record<Exclude<BadgeKind, "display">, Record<string, BadgeTone>> = {
  order: { pending_payment: "warning", pending_confirmation: "warning", confirmed: "info", processing: "info", completed: "success", cancelled: "danger" },
  payment: { pending: "warning", initiated: "info", processing: "info", paid: "success", failed: "danger", cancelled: "danger", partially_refunded: "return", refunded: "return" },
  shipment: {
    pending: "warning",
    pickup_requested: "info",
    picked_up: "info",
    in_transit: "info",
    out_for_delivery: "info",
    delivered: "success",
    delivery_failed: "danger",
    returned_to_merchant: "return",
    cancelled: "danger",
  },
  generic: {
    active: "success",
    published: "success",
    enabled: "success",
    in_stock: "success",
    yes: "success",
    inactive: "neutral",
    disabled: "neutral",
    draft: "neutral",
    archived: "neutral",
    expired: "neutral",
    low_stock: "warning",
    scheduled: "info",
    pending: "warning",
    blocked: "danger",
    out_of_stock: "danger",
    failed: "danger",
    completed: "success",
    error: "danger",
    sent: "success",
    queued: "info",
  },
};

export function badgeTone(status: string, kind: BadgeKind = "generic"): BadgeTone {
  if (kind === "display") return statusTone(status);
  const key = status.toLowerCase().replace(/[\s-]+/g, "_");
  return TONES[kind][key] ?? TONES.generic[key] ?? "neutral";
}

export function badgeClass(tone: BadgeTone): string {
  return tone === "neutral" ? NEUTRAL_BADGE_CLASS : STATUS_BADGE_CLASS[tone];
}

export function StatusBadge({ status, kind = "generic", label, className = "" }: { status: string; kind?: BadgeKind; label?: string; className?: string }) {
  const language = useAdminLanguage();
  const tone = badgeTone(status, kind);
  const text = label ?? (kind === "display" ? statusLabel(status, language) : humanizeStatus(status));
  return <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${badgeClass(tone)} ${className}`} data-tone={tone}>{text}</span>;
}
