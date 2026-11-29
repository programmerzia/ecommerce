"use client";

import { copyText } from "@/lib/clipboard";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Copy, PhoneCall, Printer, StickyNote, X } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useStaff } from "@/context/StaffContext";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { OrderActions } from "@/components/admin/OrderActions";
import { RiskPanel } from "@/components/admin/RiskPanel";
import { ShipmentSection } from "@/components/admin/ShipmentSection";
import { OrderThumb } from "@/components/orders/OrderThumb";
import { InvoiceView } from "@/components/tracking/InvoiceView";
import { formatDate } from "@/lib/formatters";
import {
  adminOrders,
  formatMoney,
  humanizeStatus,
  orderItemName,
  orderItemVariant,
  localPhone,
  paymentMethodLabel,
  paymentStatusLabel,
  placeName,
  serializeError,
  statusLabel,
  statusTone,
  vatLine,
  STATUS_BADGE_CLASS,
  type AdminOrderDetail,
  type SerializedApiError,
} from "@/lib/api";

interface AdminOrderModalProps {
  orderId: string;
  zoneName: (code: string) => string;
  onClose: () => void;
  /** Called with every fresh copy of the order from the server so the list row can follow it. */
  onChanged: (order: AdminOrderDetail) => void;
}

/** One order for staff: customer, address, items, payment, status history, internal notes and the actions. */
export function AdminOrderModal({ orderId, zoneName, onClose, onChanged }: AdminOrderModalProps) {
  const { language } = useLocale();
  const { can } = useStaff();
  const toast = useToast();
  const bn = language === "bn";

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [showInvoice, setShowInvoice] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const load = useCallback(() => {
    adminOrders
      .get(orderId)
      .then((fresh) => {
        setOrder(fresh);
        setError(null);
        onChanged(fresh);
      })
      .catch((e) => setError(serializeError(e)));
    // onChanged is a stable setter wrapper in the page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  useEffect(() => {
    setOrder(null);
    load();
  }, [load]);

  // Shipment effects on the order (completed, COD paid, restock) land through a queue a moment later: read it now and once more shortly.
  const laterRead = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (laterRead.current) clearTimeout(laterRead.current); }, []);
  const refetchSoon = useCallback(() => {
    load();
    if (laterRead.current) clearTimeout(laterRead.current);
    laterRead.current = setTimeout(load, 1500);
  }, [load]);

  const accept = (fresh: AdminOrderDetail) => {
    setOrder(fresh);
    onChanged(fresh);
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = noteText.trim();
    if (!body || !order) return;
    setSavingNote(true);
    try {
      accept(await adminOrders.addNote(order.id, body));
      setNoteText("");
      toast.success(bn ? "নোট যোগ হয়েছে" : "Note added");
    } catch (err) {
      toast.error(err);
    } finally {
      setSavingNote(false);
    }
  };

  const copyPhone = (phone: string) => {
    void copyText(phone).then(() => toast.success(bn ? "নম্বর কপি হয়েছে" : `Copied ${phone}`)).catch(() => {});
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in overflow-y-auto" role="dialog" aria-modal="true" aria-label="Order details">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-3xl w-full my-6 p-6 space-y-5 text-slate-900 dark:text-slate-100" data-testid="admin-order-modal">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Order</span>
            <h2 className="text-lg font-black font-mono">{order ? `#${order.order_number}` : "..."}</h2>
            {order && (
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${STATUS_BADGE_CLASS[statusTone(order.display_status)]}`} data-testid="admin-order-status">
                  {statusLabel(order.display_status, "en")}
                </span>
                <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  {paymentMethodLabel(order.payment_method, "en")} ({paymentStatusLabel(order.payment_status, "en")})
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{formatDate(order.placed_at, "en")}</span>
                {order.needs_review && (
                  <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 rounded-full" data-testid="needs-review-badge">
                    Needs review
                  </span>
                )}
              </div>
            )}
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <ErrorState error={error} onRetry={load} />}
        {!error && !order && <div className="h-56 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />}

        {order && (
          <>
            <div className="text-xs">
              <OrderActions orderId={order.id} orderNumber={order.order_number} status={order.status} onUpdated={accept} onConflict={load} />
            </div>

            <RiskPanel order={order} onUpdated={accept} onConflict={load} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Customer & Destination</span>
                <p className="font-bold text-slate-900 dark:text-white">{order.customer.name}</p>
                <div className="flex items-center gap-2">
                  <a href={`tel:${localPhone(order.customer.phone)}`} className="font-mono text-emerald-600 dark:text-emerald-400 hover:underline font-bold inline-flex items-center gap-1">
                    <PhoneCall className="w-3 h-3" />
                    <span>{localPhone(order.customer.phone)}</span>
                  </a>
                  <button onClick={() => copyPhone(localPhone(order.customer.phone))} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded" title="Copy phone number">
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
                {order.customer.email && <p className="text-slate-500 dark:text-slate-400">{order.customer.email}</p>}
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">{order.customer_id === null ? "Guest order" : `Customer #${order.customer_id}`}</p>
                <p className="text-slate-600 dark:text-slate-300 leading-snug pt-1">
                  {order.address.recipient_name}, {localPhone(order.address.phone)}
                  <br />
                  {order.address.address_line}
                  {order.address.landmark ? ` (${order.address.landmark})` : ""}
                  <br />
                  {placeName(order.address.upazila, "en")}, {placeName(order.address.district, "en")}, {placeName(order.address.division, "en")}
                </p>
                <span className="inline-block text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded">{zoneName(order.delivery_zone_code)}</span>
                {order.customer_note && (
                  <p className="text-[11px] bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 rounded-lg px-2.5 py-1.5 mt-1">
                    Customer note: {order.customer_note}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Payment</span>
                <div className="space-y-1">
                  <Line label="Subtotal" value={formatMoney(order.subtotal, "en")} />
                  {order.discount_total.amount > 0 && <Line label={`Discount${order.coupon_code ? ` (${order.coupon_code})` : ""}`} value={`-${formatMoney(order.discount_total, "en")}`} />}
                  <Line label="Delivery" value={formatMoney(order.delivery_charge, "en")} />
                  {(() => {
                    const vat = vatLine(order, "en");
                    return vat ? <Line label={vat.label} value={formatMoney(vat.amount, "en")} /> : null;
                  })()}
                  <div className="flex justify-between font-bold border-t border-slate-100 dark:border-slate-800 pt-1">
                    <span>Grand total</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">{formatMoney(order.grand_total, "en")}</span>
                  </div>
                </div>
                {order.payment && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {paymentMethodLabel(order.payment.method, "en")}: {paymentStatusLabel(order.payment.status, "en")}, {formatMoney(order.payment.amount, "en")}
                  </p>
                )}
                {order.cancel_reason && <p className="text-[11px] text-red-700 dark:text-red-300">Cancelled: {order.cancel_reason}</p>}

                <div className="pt-2">
                  <ShipmentSection order={order} onRefetch={refetchSoon} />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Items ({order.item_count})</span>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {order.items.map((item) => (
                  <div key={item.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <OrderThumb url={item.thumbnail_url} alt={item.name_en} size="w-9 h-9" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white">{orderItemName(item, "en")}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {orderItemVariant(item, "en") ? `${orderItemVariant(item, "en")} · ` : ""}SKU {item.sku} · x{item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono font-bold shrink-0">{formatMoney(item.line_total, "en")}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Status History</span>
                <ol className="space-y-2" data-testid="order-history">
                  {order.history.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className={`w-2 h-2 rounded-full mt-1 shrink-0 ${h.machine === "payment" ? "bg-blue-500" : "bg-emerald-500"}`} />
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">
                          <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 mr-1">{h.machine}</span>
                          {h.from_status ? `${humanizeStatus(h.from_status)} → ` : ""}
                          {humanizeStatus(h.to_status)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {h.actor_type === "staff" ? h.actor_name ?? "Staff" : h.actor_type === "system" ? "System" : h.actor_id === null ? "Guest" : "Customer"} · {formatDate(h.created_at, "en")}
                        </p>
                        {h.note && <p className="text-[11px] text-slate-600 dark:text-slate-300">{h.note}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                  <StickyNote className="w-3 h-3" /> Internal Notes
                </span>
                {order.notes.length === 0 && <p className="text-[11px] text-slate-400 dark:text-slate-500">No notes yet.</p>}
                <ul className="space-y-2" data-testid="order-notes">
                  {order.notes.map((n) => (
                    <li key={n.id} className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                      <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{n.body}</p>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{n.staff_name ?? "Staff"} · {formatDate(n.created_at, "en")}</p>
                    </li>
                  ))}
                </ul>
                {can("orders.manage") && (
                  <form onSubmit={saveNote} className="space-y-1.5">
                    <textarea
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      rows={2}
                      maxLength={2000}
                      placeholder="Add an internal note (never shown to the customer)"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-emerald-500 resize-none"
                      data-testid="order-note-input"
                    />
                    <button type="submit" disabled={!noteText.trim() || savingNote} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white disabled:opacity-50" data-testid="order-note-save">
                      {savingNote ? "Saving..." : "Add note"}
                    </button>
                  </form>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => setShowInvoice((v) => !v)} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white">
                <Printer className="w-3.5 h-3.5" />
                <span>{showInvoice ? "Hide Tax Invoice" : "View Tax Invoice"}</span>
              </button>
              {showInvoice && <InvoiceView order={order} />}
            </div>
          </>
        )}
      </div>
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
