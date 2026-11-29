"use client";

/** Bulk-bar buttons that open the multi-order print page for the given orders (invoices, A4 packing slips, 100 x 150 mm labels). */

import React from "react";
import { useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import { MAX_PRINT_ORDERS, printOrdersUrl, type PrintDoc, type PrintSizeChoice } from "@/lib/api";
import { smallButton } from "./ui";
import { useAdminLanguage } from "./i18n";

export function PrintSelected({ orderIds }: { orderIds: string[] }) {
  const router = useRouter();
  const bn = useAdminLanguage() === "bn";
  const go = (doc: PrintDoc, size: PrintSizeChoice = "a4") => router.push(printOrdersUrl(orderIds, doc, size));
  const tooMany = orderIds.length > MAX_PRINT_ORDERS;
  const options: { doc: PrintDoc; size: PrintSizeChoice; label: string; testId: string }[] = [
    { doc: "invoice", size: "a4", label: bn ? "ইনভয়েস" : "Invoices", testId: "print-invoices" },
    { doc: "packing", size: "a4", label: bn ? "প্যাকিং স্লিপ" : "Packing slips", testId: "print-packing" },
    { doc: "packing", size: "label", label: bn ? "লেবেল" : "Labels", testId: "print-labels" },
  ];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {options.map((o) => (
        <button key={o.testId} type="button" disabled={orderIds.length === 0 || tooMany} onClick={() => go(o.doc, o.size)} className={`${smallButton} inline-flex items-center gap-1`} data-testid={o.testId} title={tooMany ? `${MAX_PRINT_ORDERS} max` : undefined}>
          <Printer className="w-3 h-3" /> {o.label}
        </button>
      ))}
    </span>
  );
}
