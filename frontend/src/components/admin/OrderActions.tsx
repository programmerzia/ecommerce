"use client";

import React, { useState } from "react";
import { Package, PhoneCall, XCircle } from "lucide-react";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { useToast } from "@/components/common/ToastProvider";
import { CancelOrderDialog } from "@/components/orders/CancelOrderDialog";
import {
  ApiError,
  adminOrderActionsFor,
  adminOrders,
  classifyOrderError,
  orderFailureText,
  type AdminOrderDetail,
  type OrderStatusCode,
} from "@/lib/api";

interface OrderActionsProps {
  orderId: string;
  orderNumber: string;
  status: OrderStatusCode;
  /** The server's answer after a successful action. Nothing is changed on the screen before it arrives. */
  onUpdated: (order: AdminOrderDetail) => void;
  /** The order moved under the user's feet (INVALID_STATUS_TRANSITION): the parent re-reads it. */
  onConflict: () => void;
}

/** Confirm, send to packing and cancel, shown by status and permission. The API is the judge of every move. */
export function OrderActions({ orderId, orderNumber, status, onUpdated, onConflict }: OrderActionsProps) {
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const [busy, setBusy] = useState<"confirm" | "process" | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const actions = adminOrderActionsFor(status, can);

  const run = async (kind: "confirm" | "process") => {
    setBusy(kind);
    try {
      const updated = await (kind === "confirm" ? adminOrders.confirm(orderId, "Phone verified") : adminOrders.process(orderId));
      onUpdated(updated);
      toast.success(
        kind === "confirm"
          ? bn ? `অর্ডার #${orderNumber} নিশ্চিত হয়েছে` : `Order #${orderNumber} confirmed`
          : bn ? `অর্ডার #${orderNumber} প্যাকিংয়ে গেছে` : `Order #${orderNumber} moved to packing`,
      );
    } catch (e) {
      const failure = classifyOrderError(e);
      if (failure.kind === "invalid_transition") {
        toast.error(new ApiError("INVALID_STATUS_TRANSITION", orderFailureText(failure, language), 409));
        onConflict();
      } else {
        toast.error(e);
      }
    } finally {
      setBusy(null);
    }
  };

  if (!actions.confirm && !actions.process && !actions.cancel) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {actions.confirm && (
        <button
          onClick={() => void run("confirm")}
          disabled={busy !== null}
          className="bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-60 text-white dark:text-slate-950 font-extrabold px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm active:scale-95"
          data-testid="order-confirm"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          <span>{busy === "confirm" ? "..." : "Verify Phone & Confirm"}</span>
        </button>
      )}

      {actions.process && (
        <button
          onClick={() => void run("process")}
          disabled={busy !== null}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-bold px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow-sm active:scale-95"
          data-testid="order-process"
        >
          <Package className="w-3.5 h-3.5" />
          <span>{busy === "process" ? "..." : "Send to Packing"}</span>
        </button>
      )}

      {actions.cancel && (
        <button
          onClick={() => setCancelling(true)}
          disabled={busy !== null}
          className="bg-red-50 dark:bg-red-500/20 hover:bg-red-100 dark:hover:bg-red-500/30 text-red-700 dark:text-red-300 font-bold px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 transition flex items-center gap-1.5"
          data-testid="order-cancel"
        >
          <XCircle className="w-3.5 h-3.5" />
          <span>Cancel</span>
        </button>
      )}

      {cancelling && (
        <CancelOrderDialog
          staff
          orderNumber={orderNumber}
          onClose={() => setCancelling(false)}
          onFailure={(failure) => failure.kind === "invalid_transition" && onConflict()}
          onSubmit={async (reason) => {
            const updated = await adminOrders.cancel(orderId, reason);
            onUpdated(updated);
            setCancelling(false);
            toast.success(bn ? `অর্ডার #${orderNumber} বাতিল হয়েছে` : `Order #${orderNumber} cancelled`);
          }}
        />
      )}
    </div>
  );
}

