"use client";

import React, { useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useStaff } from "@/context/StaffContext";
import { useToast } from "@/components/common/ToastProvider";
import { formatDate } from "@/lib/formatters";
import { ApiError, adminRisk, formatMoney, riskReasonLabel, type AdminOrderDetail } from "@/lib/api";

/**
 * The COD risk decision of one order (ORD-07): why it was flagged, and the "clear review" action.
 * The server decides; the panel shows its answer and never changes before the API replies.
 */
export function RiskPanel({ order, onUpdated, onConflict }: { order: AdminOrderDetail; onUpdated: (order: AdminOrderDetail) => void; onConflict: () => void }) {
  const { can } = useStaff();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const risk = order.risk;
  if (!risk) return null;

  const clear = async () => {
    setBusy(true);
    try {
      onUpdated(await adminRisk.clearReview(order.id, note));
      setNote("");
      toast.success("Review cleared");
    } catch (e) {
      if (e instanceof ApiError && e.code === "RISK_REVIEW_NOT_PENDING") {
        toast.error(new ApiError(e.code, "This order is no longer waiting for a review. It was refreshed.", e.status));
        onConflict();
      } else {
        toast.error(e);
      }
    } finally {
      setBusy(false);
    }
  };

  const flagged = order.needs_review;

  return (
    <div
      className={`rounded-xl border p-3.5 text-xs space-y-2 ${flagged ? "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30" : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"}`}
      data-testid="risk-panel"
    >
      <div className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-white">
        {flagged ? <ShieldAlert className="w-4 h-4 text-amber-600" /> : <ShieldCheck className="w-4 h-4 text-emerald-600" />}
        <span>{flagged ? "Needs review before confirming" : risk.decision === "review" ? "Review finished" : "No risk flag"}</span>
      </div>

      {risk.reasons.length > 0 && (
        <ul className="list-disc pl-5 text-slate-700 dark:text-slate-300" data-testid="risk-reasons">
          {risk.reasons.map((r) => (
            <li key={r}>
              {riskReasonLabel(r)}
              {r === "cod_value_over_threshold" && (
                <span className="text-slate-500 dark:text-slate-400"> ({formatMoney(risk.order_total, "en")} against {formatMoney(risk.review_threshold, "en")})</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {risk.reviewed_at && (
        <p className="text-slate-500 dark:text-slate-400">
          Reviewed {formatDate(risk.reviewed_at, "en")}
          {risk.reviewed_by_name ? ` by ${risk.reviewed_by_name}` : ""}
          {risk.review_note ? `: ${risk.review_note}` : ""}
        </p>
      )}

      {flagged && can("orders.manage") && (
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Note (optional), e.g. Called the customer"
            aria-label="Review note"
            className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs focus:outline-none focus:border-emerald-500"
          />
          <button onClick={() => void clear()} disabled={busy} className="bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-extrabold px-3.5 py-1.5 rounded-lg transition" data-testid="risk-clear">
            {busy ? "..." : "Clear review"}
          </button>
        </div>
      )}
    </div>
  );
}
