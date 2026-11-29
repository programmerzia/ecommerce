"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { InvoiceView } from "@/components/tracking/InvoiceView";
import { PackingSlipView, PrintPage, type PrintSize } from "@/components/tracking/PackingSlipView";
import { NoPermission } from "@/components/admin/ui";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { adminOrders, parsePrintIds, printOrdersUrl, serializeError, type AdminOrderDetail } from "@/lib/api";

type Doc = "invoice" | "packing";

/**
 * /admin/orders/print?ids=a,b,c&doc=invoice|packing&size=a4|label: one print job for many orders. Each order starts on a new
 * page. Orders that fail to load are listed above the documents (hidden when printing) so none goes missing silently.
 */
export default function PrintManyPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-white dark:bg-slate-900 animate-pulse" aria-busy="true" />}>
      <PrintMany />
    </Suspense>
  );
}

const CONCURRENCY = 5;

function PrintMany() {
  const params = useSearchParams();
  const router = useRouter();
  const { can } = useStaff();
  const { language } = useLocale();
  const bn = language === "bn";
  const ids = useMemo(() => parsePrintIds(params.get("ids")), [params]);
  const doc: Doc = params.get("doc") === "packing" ? "packing" : "invoice";
  const size: PrintSize = params.get("size") === "label" ? "label" : "a4";
  const [orders, setOrders] = useState<Record<string, AdminOrderDetail>>({});
  const [failed, setFailed] = useState<{ id: string; message: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const allowed = can("orders.view");

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    setLoading(true);
    setOrders({});
    setFailed([]);
    const queue = [...ids];
    const worker = async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
        try {
          const order = await adminOrders.get(id);
          if (!cancelled) setOrders((current) => ({ ...current, [id]: order }));
        } catch (e) {
          if (!cancelled) setFailed((current) => [...current, { id, message: serializeError(e).message }]);
        }
      }
    };
    Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker)).finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [ids, allowed]);

  if (!allowed) return <NoPermission what="view orders" />;

  const ready = ids.map((id) => orders[id]).filter((o): o is AdminOrderDetail => Boolean(o));
  const go = (next: { doc?: Doc; size?: PrintSize }) => router.replace(printOrdersUrl(ids, next.doc ?? doc, next.size ?? size));
  const pill = (active: boolean) => `px-3 py-1.5 rounded-lg text-xs font-bold ${active ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="print:hidden flex flex-wrap items-center gap-3">
        <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
          <ArrowLeft className="w-4 h-4" /> {bn ? "অর্ডার তালিকা" : "Back to orders"}
        </Link>
        <div className="flex gap-1.5">
          <button type="button" className={pill(doc === "invoice")} onClick={() => go({ doc: "invoice" })}>{bn ? "ইনভয়েস" : "Invoices"}</button>
          <button type="button" className={pill(doc === "packing")} onClick={() => go({ doc: "packing" })}>{bn ? "প্যাকিং স্লিপ" : "Packing slips"}</button>
        </div>
        {doc === "packing" && (
          <div className="flex gap-1.5">
            <button type="button" className={pill(size === "a4")} onClick={() => go({ size: "a4" })}>A4</button>
            <button type="button" className={pill(size === "label")} onClick={() => go({ size: "label" })}>{bn ? "লেবেল (১০০×১৫০ মিমি)" : "Label (100 × 150 mm)"}</button>
          </div>
        )}
        <span className="text-xs text-slate-500 dark:text-slate-400" data-testid="print-count">{ready.length} / {ids.length}</span>
        <button type="button" onClick={() => window.print()} disabled={loading || ready.length === 0} className="ml-auto inline-flex items-center gap-2 bg-slate-900 dark:bg-emerald-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl disabled:opacity-50">
          <Printer className="w-4 h-4" /> {bn ? "প্রিন্ট" : "Print all"}
        </button>
      </div>

      {failed.length > 0 && (
        <div role="alert" className="print:hidden text-xs bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl p-3 text-rose-800 dark:text-rose-300" data-testid="print-failed">
          {bn ? "এই অর্ডারগুলো লোড হয়নি, তাই প্রিন্টে নেই:" : "These orders could not be loaded and are not in the print:"}
          <ul className="list-disc ml-5 mt-1">
            {failed.map((f) => <li key={f.id}><span className="font-mono">{f.id}</span>: {f.message}</li>)}
          </ul>
        </div>
      )}

      {ids.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">{bn ? "কোনো অর্ডার বাছা হয়নি।" : "No orders were chosen. Select orders in the list and use Print."}</p>
      ) : loading && ready.length === 0 ? (
        <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 animate-pulse" aria-busy="true" />
      ) : (
        ready.map((order, i) => (
          <div key={order.id} className={i < ready.length - 1 ? "break-after-page print:break-after-page" : ""} data-testid="print-doc">
            {doc === "packing" ? (
              <PackingSlipView order={order} size={size} />
            ) : (
              <>
                <PrintPage size="a4" />
                <InvoiceView order={order} />
              </>
            )}
          </div>
        ))
      )}
    </div>
  );
}
