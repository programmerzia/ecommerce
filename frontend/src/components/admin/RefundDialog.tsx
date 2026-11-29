"use client";

import React, { useRef, useState } from "react";
import { FieldError, Modal, ghostButton, inputClass, labelClass, primaryButton } from "@/components/admin/ui";
import { useLocale } from "@/context/LocaleContext";
import {
  MANUAL_REFUND_METHODS,
  classifyReturnError,
  createAttemptKeys,
  formatMoney,
  parseTakaToPoisha,
  poishaToTakaText,
  refundBody,
  refundFormProblem,
  refundMethodLabel,
  refundNeedsReference,
  returnFailureText,
  type Money,
  type RefundBody,
  type RefundMethod,
} from "@/lib/api";

/**
 * Records a refund (COD money is sent outside the system, staff note it here). Used for a return's refund and for a direct payment
 * refund. The amount starts at `defaultAmount` (the server's figure) and cannot exceed `max`. One Idempotency-Key per attempt: the
 * same form content retried reuses it, an edited form gets a new one.
 */
export function RefundDialog({
  title,
  subtitle,
  defaultAmount,
  max,
  allowOriginal = false,
  defaultMethod = "bkash",
  onSubmit,
  onClose,
}: {
  title: string;
  subtitle?: string;
  defaultAmount: Money;
  /** The most that can be refunded, when known. */
  max?: Money | null;
  /** Offer "original payment method" (an online payment with a refund-capable gateway). */
  allowOriginal?: boolean;
  /** Preselected method, e.g. the one the customer asked for. */
  defaultMethod?: RefundMethod;
  /** Throw (the ApiError) to keep the dialog open with the message. */
  onSubmit: (body: RefundBody & { amount: number }, idempotencyKey: string) => Promise<void>;
  onClose: () => void;
}) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [method, setMethod] = useState<RefundMethod>(defaultMethod);
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState(poishaToTakaText(defaultAmount.amount));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const keys = useRef(createAttemptKeys());

  const methods: RefundMethod[] = allowOriginal ? [...MANUAL_REFUND_METHODS, "original"] : MANUAL_REFUND_METHODS;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const amountPoisha = parseTakaToPoisha(amount);
    const found = refundFormProblem({ method, reference, amountPoisha, maxPoisha: max?.amount ?? null });
    setProblem(found);
    if (found || amountPoisha === null) return;
    const body = refundBody({ method, reference, amountPoisha, note });
    setBusy(true);
    setFailure(null);
    try {
      await onSubmit(body, keys.current.keyFor(body));
    } catch (err) {
      setFailure(returnFailureText(classifyReturnError(err), language, (m) => formatMoney(m, language)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3 text-xs" data-testid="refund-form">
        <div>
          <label htmlFor="refund-method" className={labelClass}>{bn ? "রিফান্ডের মাধ্যম" : "Refund method"}</label>
          <select id="refund-method" value={method} onChange={(e) => setMethod(e.target.value as RefundMethod)} className={inputClass}>
            {methods.map((m) => (
              <option key={m} value={m}>{refundMethodLabel(m, language)}</option>
            ))}
          </select>
        </div>
        {refundNeedsReference(method) && (
          <div>
            <label htmlFor="refund-ref" className={labelClass}>{bn ? "ট্রানজ্যাকশন রেফারেন্স" : "Transaction reference"}</label>
            <input id="refund-ref" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} className={inputClass} placeholder="TRX123ABC" />
          </div>
        )}
        <div>
          <label htmlFor="refund-amount" className={labelClass}>{bn ? "পরিমাণ (৳)" : "Amount (৳)"}</label>
          <input id="refund-amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className={`${inputClass} font-mono`} />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {bn ? "সার্ভারের হিসাব:" : "Computed by the server:"} {formatMoney(defaultAmount, language)}
            {max ? ` · ${bn ? "সর্বোচ্চ" : "up to"} ${formatMoney(max, language)}` : ""}
          </p>
        </div>
        <div>
          <label htmlFor="refund-note" className={labelClass}>{bn ? "নোট (ঐচ্ছিক)" : "Note (optional)"}</label>
          <input id="refund-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={inputClass} />
        </div>
        <FieldError message={problem ?? undefined} />
        {failure && (
          <p role="alert" className="font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl px-3 py-2" data-testid="refund-error">
            {failure}
          </p>
        )}
        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{bn ? "বাতিল" : "Cancel"}</button>
          <button type="submit" disabled={busy} className={primaryButton} data-testid="refund-submit">
            {busy ? (bn ? "রেকর্ড হচ্ছে..." : "Recording...") : bn ? "রিফান্ড রেকর্ড করুন" : "Record refund"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
