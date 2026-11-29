"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Banknote, Check, PackageCheck, X } from "lucide-react";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { RefundDialog } from "@/components/admin/RefundDialog";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { FieldError, Modal, NoPermission, cardClass, ghostButton, inputClass, primaryButton, smallButton } from "@/components/admin/ui";
import { ReturnStatusPill } from "@/components/orders/ReturnStatusPill";
import { formatDate } from "@/lib/formatters";
import {
  adminReturns,
  classifyReturnError,
  createAttemptKeys,
  formatMoney,
  localPhone,
  receiveInputFrom,
  receiveProblems,
  refundMethodLabel,
  returnFailureText,
  returnItemName,
  returnReasonLabel,
  serializeError,
  type AdminReturn,
  type RefundMethod,
  type SerializedApiError,
} from "@/lib/api";

type Dialog = "reject" | "cancel" | "receive" | "refund" | null;

/** One return in full: items, photos, the customer's refund preference, and the staff steps (approve, reject, cancel, receive, refund). */
export default function AdminReturnDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const lang = bn ? "bn" : "en";

  const [ret, setRet] = useState<AdminReturn | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [justReceived, setJustReceived] = useState(false);

  const load = useCallback(() => {
    adminReturns
      .get(id)
      .then((r) => {
        setRet(r);
        setError(null);
      })
      .catch((e) => setError(serializeError(e)));
  }, [id]);
  useEffect(() => {
    if (can("returns.view")) load();
  }, [can, load]);

  if (!can("returns.view")) return <NoPermission what="view returns" />;

  const manage = can("returns.manage");
  const next = ret?.next_statuses ?? [];
  const allows = (status: string, fallback: boolean) => (next.length > 0 ? next.includes(status) : fallback);
  const canApprove = !!ret && manage && allows("approved", ret.status === "requested");
  const canReject = !!ret && manage && allows("rejected", ret.status === "requested");
  const canCancel = !!ret && manage && allows("cancelled", ["requested", "approved", "pickup_arranged"].includes(ret.status));
  const canReceive = !!ret && manage && allows("received", ["approved", "pickup_arranged"].includes(ret.status));
  const canRefund = !!ret && can("payments.refund") && ret.status === "received";

  const run = async (action: () => Promise<AdminReturn>, done: string) => {
    setBusy(true);
    try {
      setRet(await action());
      toast.success(done);
      return true;
    } catch (e) {
      const failure = classifyReturnError(e);
      toast.error(failure.kind === "invalid_transition" ? new Error(returnFailureText(failure, language)) : e);
      if (failure.kind === "invalid_transition") load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <Link href="/admin/returns" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
        <ArrowLeft className="w-4 h-4" /> {bn ? "সব রিটার্ন" : "All returns"}
      </Link>

      {error && <ErrorState error={error} onRetry={load} />}
      {!error && !ret && <div className="h-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />}

      {ret && (
        <>
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">{bn ? "রিটার্ন" : "Return"}</span>
              <h1 className="text-2xl font-black font-mono text-slate-900 dark:text-white" data-testid="return-page-number">{ret.return_number}</h1>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <ReturnStatusPill status={ret.status} />
                <span className="text-slate-500 dark:text-slate-400">{formatDate(ret.created_at, lang)}</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs" data-testid="return-actions">
              {canApprove && (
                <button type="button" disabled={busy} onClick={() => void run(() => adminReturns.approve(ret.id), bn ? "অনুমোদিত" : "Return approved")} className={primaryButton} data-testid="return-approve">
                  <Check className="w-4 h-4" /> {bn ? "অনুমোদন" : "Approve"}
                </button>
              )}
              {canReceive && (
                <button type="button" disabled={busy} onClick={() => setDialog("receive")} className={primaryButton} data-testid="return-receive">
                  <PackageCheck className="w-4 h-4" /> {bn ? "পণ্য গ্রহণ" : "Receive items"}
                </button>
              )}
              {canRefund && (
                <button type="button" disabled={busy} onClick={() => setDialog("refund")} className={primaryButton} data-testid="return-refund">
                  <Banknote className="w-4 h-4" /> {bn ? "রিফান্ড" : "Refund"}
                </button>
              )}
              {canReject && (
                <button type="button" disabled={busy} onClick={() => setDialog("reject")} className={`${smallButton} py-2 text-red-700 dark:text-red-300`} data-testid="return-reject">
                  <X className="w-3.5 h-3.5 inline" /> {bn ? "প্রত্যাখ্যান" : "Reject"}
                </button>
              )}
              {canCancel && (
                <button type="button" disabled={busy} onClick={() => setDialog("cancel")} className={`${smallButton} py-2`} data-testid="return-cancel">
                  {bn ? "বাতিল" : "Cancel return"}
                </button>
              )}
            </div>
          </div>

          {ret.status === "received" && (can("payments.refund") ? (
            <div className="flex items-start gap-2 text-xs font-bold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl px-4 py-3" data-testid="refund-next-step">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                {justReceived ? (bn ? "পণ্য গ্রহণ হয়েছে। " : "Items received. ") : ""}
                {bn ? "গ্রহণ করলেই স্বয়ংক্রিয়ভাবে টাকা ফেরত হয় না। পরের ধাপ: রিফান্ড রেকর্ড করুন।" : "Receiving does not refund automatically. Next step: record the refund."}
              </p>
            </div>
          ) : (
            <p className="text-xs font-bold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl px-4 py-3">
              {bn ? "পণ্য গ্রহণ হয়েছে, কিন্তু রিফান্ড বাকি। রিফান্ড করার অনুমতি আছে এমন স্টাফ এটি রেকর্ড করবেন।" : "Items are received but not refunded yet. Staff with refund permission record the refund."}
            </p>
          ))}

          {ret.review_note && (
            <p className="text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5">
              <strong>{bn ? "রিভিউ নোট:" : "Review note:"}</strong> {ret.review_note}
              {ret.reviewed_by_name ? ` (${ret.reviewed_by_name})` : ""}
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <section className={`${cardClass} p-5 space-y-3`} aria-label="Items">
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">{bn ? "পণ্য" : "Items"} ({ret.items.length})</h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {ret.items.map((it) => (
                    <div key={it.id} className="py-3 text-xs space-y-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white">{returnItemName(it, lang)}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">SKU <span className="font-mono">{it.sku}</span> · {bn ? "অনুরোধ" : "Requested"} {it.quantity}</p>
                        </div>
                        <span className="font-mono font-bold shrink-0">{formatMoney(it.refund_amount, lang)}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{bn ? "কারণ:" : "Reason:"} <strong>{returnReasonLabel(it, lang)}</strong>{it.note ? ` · ${it.note}` : ""}</p>
                      {ret.received_at && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400" data-testid="received-line">
                          {bn ? "গ্রহণ:" : "Received:"} {it.received_quantity} ({bn ? "পুনঃবিক্রয়যোগ্য" : "resellable"} {it.resellable_quantity}, {bn ? "ক্ষতিগ্রস্ত" : "damaged"} {it.damaged_quantity})
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                {ret.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1" data-testid="return-photos">
                    {ret.images.map((img) => (
                      <a key={img.path} href={img.url} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.thumbnail_url ?? img.url} alt="" className="w-20 h-20 object-cover rounded-lg border border-slate-200 dark:border-slate-700" />
                      </a>
                    ))}
                  </div>
                )}
                <div className="ml-auto w-full sm:w-72 space-y-1 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Line label={bn ? "পণ্যের রিফান্ড" : "Items refund"} value={formatMoney(ret.items_refund_total, lang)} />
                  {ret.delivery_refund.amount > 0 && <Line label={bn ? "ডেলিভারি রিফান্ড" : "Delivery refund"} value={formatMoney(ret.delivery_refund, lang)} />}
                  <div className="flex justify-between font-black text-sm border-t border-slate-100 dark:border-slate-800 pt-1.5">
                    <span>{bn ? "মোট রিফান্ড" : "Refund total"}</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400" data-testid="return-refund-total">{formatMoney(ret.refund_total, lang)}</span>
                  </div>
                </div>
              </section>

              <section className={`${cardClass} p-5 space-y-3`} aria-label="Refunds">
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">{bn ? "রিফান্ড রেকর্ড" : "Refund records"}</h2>
                {ret.refunds.length === 0 && <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "এখনো কোনো রিফান্ড রেকর্ড নেই।" : "No refund recorded yet."}</p>}
                <ul className="space-y-2">
                  {ret.refunds.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 text-xs bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                      <div>
                        <p className="font-bold">{refundMethodLabel(r.method, lang)}{r.reference ? ` · ${r.reference}` : ""}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatDate(r.created_at, lang)}{r.note ? ` · ${r.note}` : ""}</p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="font-mono font-bold">{formatMoney(r.amount, lang)}</p>
                        <StatusBadge status={r.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="space-y-6">
              <section className={`${cardClass} p-5 space-y-1.5 text-xs`} aria-label="Customer and order">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">{bn ? "কাস্টমার ও অর্ডার" : "Customer and order"}</span>
                <p className="font-mono text-slate-900 dark:text-white font-bold">{localPhone(ret.customer_phone)}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{ret.customer_id === null ? (bn ? "গেস্ট" : "Guest") : `${bn ? "কাস্টমার" : "Customer"} #${ret.customer_id}`}</p>
                <Link href={`/admin/orders/${ret.order.id}`} className="inline-block font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:underline" data-testid="return-order-link">#{ret.order.order_number}</Link>
              </section>

              <section className={`${cardClass} p-5 space-y-1.5 text-xs`} aria-label="Refund preference">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">{bn ? "কাস্টমারের রিফান্ড পছন্দ" : "Customer's refund preference"}</span>
                {ret.refund_preference?.method ? (
                  <>
                    <p className="font-bold text-slate-900 dark:text-white">{refundMethodLabel(ret.refund_preference.method, lang)}</p>
                    {ret.refund_preference.account_number && <p className="font-mono">{ret.refund_preference.account_number}</p>}
                    {ret.refund_preference.account_name && <p>{ret.refund_preference.account_name}</p>}
                    {ret.refund_preference.bank_name && <p>{ret.refund_preference.bank_name}</p>}
                  </>
                ) : (
                  <p className="text-slate-500">{bn ? "দেওয়া হয়নি" : "Not given"}</p>
                )}
              </section>

              <section className={`${cardClass} p-5 space-y-1 text-xs`} aria-label="History">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">{bn ? "ইতিহাস" : "History"}</span>
                <p>{bn ? "অনুরোধ:" : "Requested:"} {formatDate(ret.created_at, lang)}</p>
                {ret.reviewed_at && <p>{bn ? "রিভিউ:" : "Reviewed:"} {formatDate(ret.reviewed_at, lang)}{ret.reviewed_by_name ? ` · ${ret.reviewed_by_name}` : ""}</p>}
                {ret.received_at && <p>{bn ? "গ্রহণ:" : "Received:"} {formatDate(ret.received_at, lang)}{ret.received_by_name ? ` · ${ret.received_by_name}` : ""}</p>}
                {ret.refunded_at && <p>{bn ? "রিফান্ড:" : "Refunded:"} {formatDate(ret.refunded_at, lang)}</p>}
                {ret.cancelled_at && <p>{bn ? "বাতিল:" : "Cancelled:"} {formatDate(ret.cancelled_at, lang)}</p>}
              </section>
            </div>
          </div>

          {dialog === "reject" && (
            <ReasonDialog
              title={bn ? "রিটার্ন প্রত্যাখ্যান" : "Reject return"}
              hint={bn ? "কারণটি কাস্টমারকে দেখানো হবে।" : "The customer sees this reason."}
              required
              confirmLabel={bn ? "প্রত্যাখ্যান" : "Reject"}
              onClose={() => setDialog(null)}
              onConfirm={async (reason) => {
                if (await run(() => adminReturns.reject(ret.id, reason), bn ? "প্রত্যাখ্যাত" : "Return rejected")) setDialog(null);
              }}
              busy={busy}
            />
          )}
          {dialog === "cancel" && (
            <ReasonDialog
              title={bn ? "রিটার্ন বাতিল" : "Cancel return"}
              hint={bn ? "ঐচ্ছিক নোট।" : "Optional note."}
              confirmLabel={bn ? "বাতিল করুন" : "Cancel return"}
              onClose={() => setDialog(null)}
              onConfirm={async (note) => {
                if (await run(() => adminReturns.cancel(ret.id, note), bn ? "বাতিল হয়েছে" : "Return cancelled")) setDialog(null);
              }}
              busy={busy}
            />
          )}
          {dialog === "receive" && (
            <ReceiveDialog
              ret={ret}
              onClose={() => setDialog(null)}
              onDone={(updated) => {
                setRet(updated);
                setDialog(null);
                setJustReceived(true);
                toast.success(bn ? "পণ্য গ্রহণ হয়েছে। এবার রিফান্ড রেকর্ড করুন।" : "Items received. Record the refund next.");
              }}
            />
          )}
          {dialog === "refund" && (
            <RefundDialog
              title={bn ? "রিটার্নের রিফান্ড" : "Refund this return"}
              subtitle={ret.return_number}
              defaultAmount={ret.refund_total}
              max={ret.refund_total}
              defaultMethod={(ret.refund_preference?.method as RefundMethod | null) ?? "bkash"}
              onClose={() => setDialog(null)}
              onSubmit={async (body, key) => {
                setRet(await adminReturns.refund(ret.id, body, key));
                setDialog(null);
                toast.success(bn ? "রিফান্ড রেকর্ড হয়েছে" : "Refund recorded");
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-slate-600 dark:text-slate-400">
      <span>{label}</span>
      <span className="font-mono text-slate-900 dark:text-white">{value}</span>
    </div>
  );
}

function ReasonDialog({ title, hint, required = false, confirmLabel, busy, onConfirm, onClose }: { title: string; hint: string; required?: boolean; confirmLabel: string; busy: boolean; onConfirm: (text: string) => void | Promise<void>; onClose: () => void }) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | undefined>();
  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="space-y-3 text-xs"
        onSubmit={(e) => {
          e.preventDefault();
          if (required && text.trim().length < 3) return setProblem("A reason of at least 3 characters is required.");
          void onConfirm(text);
        }}
      >
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500} className={`${inputClass} resize-none`} aria-label={title} autoFocus />
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
        <FieldError message={problem} />
        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>Close</button>
          <button type="submit" disabled={busy} className="px-5 py-2.5 text-white font-bold rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60">{busy ? "..." : confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Per item: how many units came back sellable and how many damaged. Resellable units go back to stock. */
function ReceiveDialog({ ret, onClose, onDone }: { ret: AdminReturn; onClose: () => void; onDone: (r: AdminReturn) => void }) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [fields, setFields] = useState<Record<number, { resellable: string; damaged: string }>>(() => Object.fromEntries(ret.items.map((i) => [i.id, { resellable: String(i.quantity), damaged: "0" }])));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<{ itemId: number | null; message: string }[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const keys = useRef(createAttemptKeys());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const input = receiveInputFrom(fields, ret.items);
    const found = receiveProblems(ret.items, input);
    setProblems(found);
    if (found.length > 0) return;
    setBusy(true);
    setFailure(null);
    try {
      onDone(await adminReturns.receive(ret.id, input, note, keys.current.keyFor({ input, note })));
    } catch (err) {
      setFailure(returnFailureText(classifyReturnError(err), language));
    } finally {
      setBusy(false);
    }
  };

  const set = (id: number, patch: Partial<{ resellable: string; damaged: string }>) => setFields((f) => ({ ...f, [id]: { ...f[id], ...patch } }));

  return (
    <Modal title={bn ? "পণ্য গ্রহণ" : "Receive items"} subtitle={ret.return_number} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-3 text-xs" data-testid="receive-form">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {bn ? "পুনঃবিক্রয়যোগ্য পণ্য স্টকে ফেরত যাবে। ক্ষতিগ্রস্ত পণ্য শুধু রেকর্ড হবে। গ্রহণ করলে টাকা স্বয়ংক্রিয়ভাবে ফেরত হয় না।" : "Resellable units go back to stock; damaged units are only recorded. Receiving does not refund the customer: record the refund afterwards."}
        </p>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {ret.items.map((it) => {
            const own = problems.find((p) => p.itemId === it.id);
            return (
              <div key={it.id} className="py-2.5 grid grid-cols-12 gap-2 items-center">
                <div className="col-span-12 sm:col-span-6 min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white">{returnItemName(it, language)}</p>
                  <p className="text-[11px] text-slate-500">{bn ? "অনুমোদিত" : "Approved"}: {it.quantity}</p>
                </div>
                <label className="col-span-6 sm:col-span-3 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {bn ? "পুনঃবিক্রয়যোগ্য" : "Resellable"}
                  <input value={fields[it.id]?.resellable ?? "0"} onChange={(e) => set(it.id, { resellable: e.target.value })} inputMode="numeric" className={`${inputClass} font-mono mt-1`} data-testid={`receive-resellable-${it.id}`} />
                </label>
                <label className="col-span-6 sm:col-span-3 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {bn ? "ক্ষতিগ্রস্ত" : "Damaged"}
                  <input value={fields[it.id]?.damaged ?? "0"} onChange={(e) => set(it.id, { damaged: e.target.value })} inputMode="numeric" className={`${inputClass} font-mono mt-1`} data-testid={`receive-damaged-${it.id}`} />
                </label>
                {own && <div className="col-span-12"><FieldError message={own.message} /></div>}
              </div>
            );
          })}
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={bn ? "নোট (ঐচ্ছিক)" : "Note (optional)"} className={inputClass} />
        <FieldError message={problems.find((p) => p.itemId === null)?.message} />
        {failure && <p role="alert" className="font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl px-3 py-2">{failure}</p>}
        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{bn ? "বাতিল" : "Cancel"}</button>
          <button type="submit" disabled={busy} className={primaryButton} data-testid="receive-submit">{busy ? "..." : bn ? "গ্রহণ নিশ্চিত করুন" : "Confirm received"}</button>
        </div>
      </form>
    </Modal>
  );
}
