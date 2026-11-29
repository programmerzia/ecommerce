"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, X } from "lucide-react";
import { AccountShell } from "@/components/account/AccountShell";
import { ErrorState } from "@/components/common/ErrorState";
import { ReturnStatusPill } from "@/components/orders/ReturnStatusPill";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import {
  RETURN_STEPS,
  formatMoney,
  isNotFound,
  refundMethodLabel,
  returnItemName,
  returnReasonLabel,
  returnStatusLabel,
  returnStepIndex,
  returnsApi,
  serializeError,
  type ReturnRequest,
  type SerializedApiError,
} from "@/lib/api";

export default function AccountReturnDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { language } = useLocale();
  const { user } = useAuth();
  const bn = language === "bn";
  const [ret, setRet] = useState<ReturnRequest | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    returnsApi
      .get(id, controller.signal)
      .then((r) => {
        setRet(r);
        setError(null);
      })
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)));
    return () => controller.abort();
  }, [id, user, reloadKey]);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const stepDate = (status: string): string | null => {
    if (!ret) return null;
    const at = status === "requested" ? ret.created_at : status === "approved" ? ret.reviewed_at : status === "received" ? ret.received_at : status === "refunded" ? ret.refunded_at : null;
    return at ? formatDate(at, language) : null;
  };

  return (
    <AccountShell title={ret ? ret.return_number : bn ? "রিটার্ন" : "Return"} signInPrompt={bn ? "রিটার্ন দেখতে সাইন ইন করুন" : "Sign in to see this return"}>
      <Link href="/account/returns" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
        <ArrowLeft className="w-3.5 h-3.5" /> {bn ? "সব রিটার্ন" : "All returns"}
      </Link>
      {error ? (
        isNotFound(error) ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{bn ? "রিটার্নটি পাওয়া যায়নি।" : "Return not found."}</p>
        ) : (
          <ErrorState error={error} onRetry={reload} />
        )
      ) : !ret ? (
        <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />
      ) : (
        <div className="space-y-5" data-testid="return-detail">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <ReturnStatusPill status={ret.status} />
            <span className="text-slate-500 dark:text-slate-400">
              {bn ? "অর্ডার" : "Order"}{" "}
              <Link href={`/account/orders/${ret.order.id}`} className="font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:underline">#{ret.order.order_number}</Link>
            </span>
          </div>

          {/* Timeline: requested -> approved -> received -> refunded, or the way it ended */}
          {ret.status === "rejected" || ret.status === "cancelled" ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-1 text-xs" data-testid="return-ended">
              <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5"><X className="w-4 h-4 text-red-500" /> {returnStatusLabel(ret.status, language)}</p>
              {ret.review_note && <p className="text-slate-600 dark:text-slate-300">{bn ? "কারণ:" : "Reason:"} {ret.review_note}</p>}
              {(ret.cancelled_at ?? ret.reviewed_at) && <p className="text-slate-500 dark:text-slate-400">{formatDate((ret.cancelled_at ?? ret.reviewed_at) as string, language)}</p>}
            </div>
          ) : (
            <ol className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs" data-testid="return-timeline">
              {RETURN_STEPS.map((step, i) => {
                const done = i <= returnStepIndex(ret.status);
                return (
                  <li key={step} className="space-y-1">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${done ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-500"}`}>
                      {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                    </span>
                    <p className={`font-bold ${done ? "text-slate-900 dark:text-white" : "text-slate-400 dark:text-slate-500"}`}>{returnStatusLabel(step, language)}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{stepDate(step)}</p>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{bn ? "পণ্যসমূহ" : "Items"}</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {ret.items.map((it) => (
                <div key={it.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white">{returnItemName(it, language)}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {(language === "bn" ? it.variant_label_bn : it.variant_label_en) ? `${language === "bn" ? it.variant_label_bn : it.variant_label_en} · ` : ""}
                      {bn ? "পরিমাণ" : "Qty"}: {it.quantity} · {returnReasonLabel(it, language)}
                    </p>
                    {it.note && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{it.note}</p>}
                  </div>
                  <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">{formatMoney(it.refund_amount, language)}</span>
                </div>
              ))}
            </div>
            {ret.images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {ret.images.map((img) => (
                  <a key={img.path} href={img.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.thumbnail_url ?? img.url} alt="" className="w-16 h-16 object-cover rounded-lg border border-slate-200 dark:border-slate-700" />
                  </a>
                ))}
              </div>
            )}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1 text-xs">
              {ret.delivery_refund.amount > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400"><span>{bn ? "ডেলিভারি চার্জ ফেরত" : "Delivery charge refund"}</span><span className="font-mono">{formatMoney(ret.delivery_refund, language)}</span></div>
              )}
              <div className="flex justify-between font-black text-sm text-slate-900 dark:text-white">
                <span>{ret.status === "refunded" ? (bn ? "ফেরত দেওয়া হয়েছে" : "Refunded") : bn ? "আনুমানিক রিফান্ড" : "Estimated refund"}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400" data-testid="return-refund-total">{formatMoney(ret.refund_total, language)}</span>
              </div>
              {ret.refund_preference?.method && (
                <p className="text-slate-500 dark:text-slate-400">
                  {bn ? "রিফান্ড পাবেন:" : "Refund to:"} {refundMethodLabel(ret.refund_preference.method, language)} {ret.refund_preference.account_number ? `· ${ret.refund_preference.account_number}` : ""}
                </p>
              )}
              {ret.status !== "refunded" && <p className="text-[11px] text-slate-400 dark:text-slate-500">{bn ? "চূড়ান্ত পরিমাণ পণ্য ফেরত পাওয়ার পর নির্ধারিত হবে।" : "The final amount is set when the items reach us."}</p>}
            </div>
          </div>
        </div>
      )}
    </AccountShell>
  );
}
