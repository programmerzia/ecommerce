"use client";

import React, { useRef, useState } from "react";
import { XCircle } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { classifyOrderError, createAttemptKeys, orderFailureText, type OrderFailure } from "@/lib/api";

interface CancelOrderDialogProps {
  orderNumber: string;
  /** Customer and guest cancel need the Idempotency-Key; the admin cancel ignores it. Throw (the ApiError) to keep the dialog open. */
  onSubmit: (reason: string, idempotencyKey: string) => Promise<void>;
  /** Called with the classified failure so the page can refresh the order (ORDER_NOT_CANCELLABLE, INVALID_STATUS_TRANSITION). */
  onFailure?: (failure: OrderFailure) => void;
  onClose: () => void;
  /** Staff cancel: the wording changes, the rules do not. */
  staff?: boolean;
}

/** Asks for the reason (3 to 500 characters, as the API requires) and cancels. The key is reused if the same reason is retried. */
export function CancelOrderDialog({ orderNumber, onSubmit, onFailure, onClose, staff = false }: CancelOrderDialogProps) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keys = useRef(createAttemptKeys());

  const trimmed = reason.trim();
  const valid = trimmed.length >= 3 && trimmed.length <= 500;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed, keys.current.keyFor({ reason: trimmed }));
    } catch (err) {
      const failure = classifyOrderError(err);
      setError(orderFailureText(failure, language));
      onFailure?.(failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in" role="dialog" aria-modal="true" aria-label="Cancel order">
      <form onSubmit={submit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-6 space-y-4 text-slate-900 dark:text-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm">{bn ? "অর্ডার বাতিল করুন" : "Cancel this order"}</h3>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">#{orderNumber}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cancel-reason" className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {bn ? "বাতিলের কারণ" : "Reason for cancelling"}
          </label>
          <textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder={bn ? "যেমন: ভুল করে অর্ডার করেছি" : staff ? "e.g. Customer asked to cancel on the phone" : "e.g. Ordered by mistake"}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-emerald-500 resize-none"
            autoFocus
          />
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            {bn ? "কমপক্ষে ৩ অক্ষর। বাতিল হলে স্টক ফেরত যায়।" : "At least 3 characters. Stock is released when the order is cancelled."}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl px-3 py-2" data-testid="cancel-error">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="text-xs font-bold px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition">
            {bn ? "ফিরে যান" : "Keep order"}
          </button>
          <button
            type="submit"
            disabled={!valid || busy}
            className="text-xs font-bold px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed text-white transition"
            data-testid="cancel-confirm"
          >
            {busy ? (bn ? "বাতিল হচ্ছে..." : "Cancelling...") : bn ? "অর্ডার বাতিল করুন" : "Cancel order"}
          </button>
        </div>
      </form>
    </div>
  );
}
