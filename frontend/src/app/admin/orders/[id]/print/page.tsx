"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { InvoiceView } from "@/components/tracking/InvoiceView";
import { PackingSlipView, PrintPage, type PrintSize } from "@/components/tracking/PackingSlipView";
import { adminOrders, serializeError, type AdminOrderDetail, type SerializedApiError } from "@/lib/api";
import { useLocale } from "@/context/LocaleContext";
import { NoPermission } from "@/components/admin/ui";
import { useStaff } from "@/context/StaffContext";

type Doc = "invoice" | "packing";

/** /admin/orders/<id>/print?doc=invoice|packing&size=a4|label. Only the document prints: the admin shell hides itself under @media print. */
export default function PrintOrderPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-white dark:bg-slate-900 animate-pulse" aria-busy="true" />}>
      <PrintOrder />
    </Suspense>
  );
}

function PrintOrder() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { can } = useStaff();
  const { language } = useLocale();
  const bn = language === "bn";
  const doc: Doc = params.get("doc") === "packing" ? "packing" : "invoice";
  const size: PrintSize = params.get("size") === "label" ? "label" : "a4";
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);

  useEffect(() => {
    if (!can("orders.view")) return;
    adminOrders.get(id).then(setOrder).catch((e) => setError(serializeError(e)));
  }, [id, can]);

  if (!can("orders.view")) return <NoPermission what="view orders" />;
  const go = (next: { doc?: Doc; size?: PrintSize }) => router.replace(`/admin/orders/${id}/print?doc=${next.doc ?? doc}&size=${next.size ?? size}`);
  const pill = (active: boolean) => `px-3 py-1.5 rounded-lg text-xs font-bold ${active ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="print:hidden flex flex-wrap items-center gap-3">
        <Link href={`/admin/orders/${id}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
          <ArrowLeft className="w-4 h-4" /> {bn ? "অর্ডারে ফিরুন" : "Back to order"}
        </Link>
        <div className="flex gap-1.5">
          <button type="button" className={pill(doc === "invoice")} onClick={() => go({ doc: "invoice", size: "a4" })}>{bn ? "ইনভয়েস" : "Invoice"}</button>
          <button type="button" className={pill(doc === "packing")} onClick={() => go({ doc: "packing" })}>{bn ? "প্যাকিং স্লিপ" : "Packing slip"}</button>
        </div>
        {doc === "packing" && (
          <div className="flex gap-1.5">
            <button type="button" className={pill(size === "a4")} onClick={() => go({ size: "a4" })}>A4</button>
            <button type="button" className={pill(size === "label")} onClick={() => go({ size: "label" })}>{bn ? "ছোট লেবেল (১০০×১৫০ মিমি)" : "Label (100 × 150 mm)"}</button>
          </div>
        )}
        <button type="button" onClick={() => window.print()} disabled={!order} className="ml-auto inline-flex items-center gap-2 bg-slate-900 dark:bg-emerald-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl disabled:opacity-50">
          <Printer className="w-4 h-4" /> {bn ? "প্রিন্ট" : "Print"}
        </button>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => { setError(null); adminOrders.get(id).then(setOrder).catch((e) => setError(serializeError(e))); }} />
      ) : !order ? (
        <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 animate-pulse" aria-busy="true" />
      ) : doc === "packing" ? (
        <PackingSlipView order={order} size={size} />
      ) : (
        <>
          <PrintPage size="a4" />
          <InvoiceView order={order} />
        </>
      )}
    </div>
  );
}
