"use client";

import { copyText } from "@/lib/clipboard";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Copy, PackageCheck, PhoneCall, Printer, ReceiptText, ShieldAlert, StickyNote, Tag } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useStaff } from "@/context/StaffContext";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { OrderActions } from "@/components/admin/OrderActions";
import { RiskPanel } from "@/components/admin/RiskPanel";
import { ShipmentSection } from "@/components/admin/ShipmentSection";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { RefundDialog } from "@/components/admin/RefundDialog";
import { NoPermission, cardClass, smallButton } from "@/components/admin/ui";
import { OrderThumb } from "@/components/orders/OrderThumb";
import { formatDate } from "@/lib/formatters";
import {
  adminOrders,
  adminRefunds,
  formatMoney,
  humanizeStatus,
  localPhone,
  locations,
  orderItemName,
  orderItemVariant,
  paymentMethodLabel,
  paymentStatusLabel,
  placeName,
  refundMethodLabel,
  refundedSoFar,
  serializeError,
  vatLine,
  type AdminOrderDetail,
  type DeliveryZone,
  type SerializedApiError,
} from "@/lib/api";

/** One order in full: the page version of the quick-view modal, with the timeline, item images and print links. */
export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const lang = bn ? "bn" : "en";

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [refunding, setRefunding] = useState(false);

  const load = useCallback(() => {
    adminOrders
      .get(id)
      .then((fresh) => {
        setOrder(fresh);
        setError(null);
      })
      .catch((e) => setError(serializeError(e)));
  }, [id]);
  useEffect(() => {
    if (can("orders.view")) load();
  }, [can, load]);
  useEffect(() => {
    locations.zones().then(setZones).catch(() => {});
  }, []);

  // Shipment effects on the order land through a queue a moment later: read now and once more shortly.
  const later = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (later.current) clearTimeout(later.current); }, []);
  const refetchSoon = useCallback(() => {
    load();
    if (later.current) clearTimeout(later.current);
    later.current = setTimeout(load, 1500);
  }, [load]);

  if (!can("orders.view")) return <NoPermission what="view orders" />;

  const zoneName = (code: string) => zones.find((z) => z.code === code)?.[bn ? "name_bn" : "name_en"] ?? code.replace(/_/g, " ");
  const copy = (text: string) => void copyText(text).then(() => toast.success(bn ? "কপি হয়েছে" : `Copied ${text}`)).catch(() => {});

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = noteText.trim();
    if (!body || !order) return;
    setSavingNote(true);
    try {
      setOrder(await adminOrders.addNote(order.id, body));
      setNoteText("");
      toast.success(bn ? "নোট যোগ হয়েছে" : "Note added");
    } catch (err) {
      toast.error(err);
    } finally {
      setSavingNote(false);
    }
  };

  // A refund needs collected money (a paid or part-refunded payment). The server checks the real balance and answers REFUND_EXCEEDS_PAYMENT.
  const refundedAmount = order ? refundedSoFar(order.refunds ?? []) : 0;
  const refundable = !!order?.payment && (order.payment_status === "paid" || order.payment_status === "partially_refunded");
  const refundBlockedReason =
    order?.payment_status === "refunded"
      ? bn ? "পুরো টাকা ইতিমধ্যে ফেরত দেওয়া হয়েছে।" : "This payment has already been refunded in full."
      : bn ? "এই অর্ডারের টাকা এখনো সংগ্রহ হয়নি, তাই রিফান্ড করার কিছু নেই।" : "No money has been collected on this order yet, so there is nothing to refund.";
  const payment = order?.payment ?? null;
  const refundableMax = payment ? { ...payment.amount, amount: Math.max(0, payment.amount.amount - refundedAmount) } : null;

  const label = (text: string) => <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">{text}</span>;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
        <ArrowLeft className="w-4 h-4" /> {bn ? "সব অর্ডার" : "All orders"}
      </Link>

      {error && <ErrorState error={error} onRetry={load} />}
      {!error && !order && <div className="h-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />}

      {order && (
        <>
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">{bn ? "অর্ডার" : "Order"}</span>
              <h1 className="text-2xl font-black font-mono text-slate-900 dark:text-white" data-testid="order-page-number">#{order.order_number}</h1>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={order.display_status} kind="display" />
                <StatusBadge status={order.payment_status} kind="payment" label={`${paymentMethodLabel(order.payment_method, lang)}: ${paymentStatusLabel(order.payment_status, lang)}`} />
                {order.needs_review && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 rounded-full">
                    <ShieldAlert className="w-3 h-3" /> {bn ? "রিভিউ দরকার" : "Needs review"}
                  </span>
                )}
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{formatDate(order.placed_at, lang)}</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <OrderActions orderId={order.id} orderNumber={order.order_number} status={order.status} onUpdated={setOrder} onConflict={load} />
              <Link href={`/admin/orders/${order.id}/print?doc=invoice`} target="_blank" className={`${smallButton} inline-flex items-center gap-1.5 py-2`}>
                <ReceiptText className="w-3.5 h-3.5" /> {bn ? "ইনভয়েস" : "Invoice"}
              </Link>
              <Link href={`/admin/orders/${order.id}/print?doc=packing&size=a4`} target="_blank" className={`${smallButton} inline-flex items-center gap-1.5 py-2`}>
                <PackageCheck className="w-3.5 h-3.5" /> {bn ? "প্যাকিং স্লিপ" : "Packing slip"}
              </Link>
              <Link href={`/admin/orders/${order.id}/print?doc=packing&size=label`} target="_blank" className={`${smallButton} inline-flex items-center gap-1.5 py-2`}>
                <Printer className="w-3.5 h-3.5" /> {bn ? "লেবেল" : "Label"}
              </Link>
            </div>
          </div>

          {order.cancel_reason && (
            <p className="text-xs font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-4 py-2.5">
              {bn ? "বাতিল:" : "Cancelled:"} {order.cancel_reason}
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <section className={`${cardClass} p-5 space-y-3`} aria-label="Items">
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">{bn ? "আইটেম" : "Items"} ({order.item_count})</h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {order.items.map((item) => (
                    <div key={item.id} className="py-3 flex items-center gap-3 text-xs">
                      <OrderThumb url={item.thumbnail_url} alt={item.name_en} size="w-14 h-14" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 dark:text-white">{orderItemName(item, lang)}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {orderItemVariant(item, lang) ? `${orderItemVariant(item, lang)} · ` : ""}SKU <span className="font-mono">{item.sku}</span>
                        </p>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <p className="text-slate-500">{formatMoney(item.unit_price, lang)} × {item.quantity}</p>
                        <p className="font-bold text-slate-900 dark:text-white">{formatMoney(item.line_total, lang)}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="ml-auto w-full sm:w-72 space-y-1 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Line label={bn ? "সাবটোটাল" : "Subtotal"} value={formatMoney(order.subtotal, lang)} />
                  {order.discount_total.amount > 0 && <Line label={`${bn ? "ছাড়" : "Discount"}${order.coupon_code ? ` (${order.coupon_code})` : ""}`} value={`-${formatMoney(order.discount_total, lang)}`} />}
                  <Line label={bn ? "ডেলিভারি" : "Delivery"} value={formatMoney(order.delivery_charge, lang)} />
                  {(() => {
                    const vat = vatLine(order, lang);
                    return vat ? <Line label={vat.label} value={formatMoney(vat.amount, lang)} /> : null;
                  })()}
                  <div className="flex justify-between font-black text-sm border-t border-slate-100 dark:border-slate-800 pt-1.5">
                    <span>{bn ? "সর্বমোট" : "Grand total"}</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">{formatMoney(order.grand_total, lang)}</span>
                  </div>
                </div>
              </section>

              <section className={`${cardClass} p-5 space-y-3`} aria-label="Shipments">
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">{bn ? "শিপমেন্ট" : "Shipments"}</h2>
                <ShipmentSection order={order} onRefetch={refetchSoon} />
              </section>

              <section className={`${cardClass} p-5 space-y-3`} aria-label="Timeline">
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">{bn ? "টাইমলাইন" : "Timeline"}</h2>
                <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-1.5 space-y-4 text-xs" data-testid="order-history">
                  {[...order.history].reverse().map((h, i) => (
                    <li key={i} className="pl-4 relative">
                      <span className={`absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${h.machine === "payment" ? "bg-blue-500" : "bg-emerald-500"}`} />
                      <p className="font-bold text-slate-800 dark:text-white">
                        <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 mr-1.5">{h.machine}</span>
                        {h.from_status ? `${humanizeStatus(h.from_status)} → ` : ""}
                        {humanizeStatus(h.to_status)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {h.actor_type === "staff" ? (h.actor_name ?? "Staff") : h.actor_type === "system" ? "System" : h.actor_id === null ? "Guest" : "Customer"} · {formatDate(h.created_at, lang)}
                      </p>
                      {h.note && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{h.note}</p>}
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            <div className="space-y-6">
              <section className={`${cardClass} p-5 space-y-1.5 text-xs`} aria-label="Customer">
                {label(bn ? "কাস্টমার" : "Customer")}
                <p className="font-bold text-slate-900 dark:text-white text-sm">{order.customer.name}</p>
                <div className="flex items-center gap-2">
                  <a href={`tel:${localPhone(order.customer.phone)}`} className="font-mono text-emerald-600 dark:text-emerald-400 hover:underline font-bold inline-flex items-center gap-1">
                    <PhoneCall className="w-3 h-3" /> {localPhone(order.customer.phone)}
                  </a>
                  <button type="button" onClick={() => copy(localPhone(order.customer.phone))} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded" aria-label="Copy phone number">
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
                {order.customer.email && <p className="text-slate-500 dark:text-slate-400">{order.customer.email}</p>}
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{order.customer_id === null ? (bn ? "গেস্ট অর্ডার" : "Guest order") : `${bn ? "কাস্টমার" : "Customer"} #${order.customer_id}`}</p>
                {order.coupon_code && (
                  <p className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    <Tag className="w-3 h-3" /> {order.coupon_code}
                  </p>
                )}
              </section>

              <section className={`${cardClass} p-5 space-y-1.5 text-xs`} aria-label="Delivery address">
                {label(bn ? "ডেলিভারি ঠিকানা" : "Delivery address")}
                <p className="font-bold text-slate-900 dark:text-white">{order.address.recipient_name}</p>
                <p className="font-mono text-slate-600 dark:text-slate-300">{localPhone(order.address.phone)}</p>
                <p className="text-slate-600 dark:text-slate-300 leading-snug">
                  {order.address.address_line}
                  {order.address.landmark ? ` (${order.address.landmark})` : ""}
                  <br />
                  {placeName(order.address.upazila, lang)}, {placeName(order.address.district, lang)}, {placeName(order.address.division, lang)}
                </p>
                <span className="inline-block text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded">{zoneName(order.delivery_zone_code)}</span>
                {order.customer_note && (
                  <p className="text-[11px] bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 rounded-lg px-2.5 py-1.5">
                    {bn ? "কাস্টমারের নোট:" : "Customer note:"} {order.customer_note}
                  </p>
                )}
              </section>

              <section className={`${cardClass} p-5 space-y-1.5 text-xs`} aria-label="Payment">
                {label(bn ? "পেমেন্ট" : "Payment")}
                <p className="text-slate-700 dark:text-slate-300">
                  {paymentMethodLabel(order.payment_method, lang)} · {paymentStatusLabel(order.payment_status, lang)}
                </p>
                {order.payment && <p className="font-mono text-slate-500">{formatMoney(order.payment.amount, lang)}</p>}
                {(order.refunds ?? []).length > 0 && (
                  <ul className="space-y-1.5 pt-1" data-testid="order-refunds">
                    {order.refunds.map((r) => (
                      <li key={r.id} className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">{formatMoney(r.amount, lang)}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {refundMethodLabel(r.method, lang)}
                          {r.reference ? ` · ${r.reference}` : ""} · {formatDate(r.created_at, lang)}
                        </p>
                        {r.note && <p className="text-[11px] text-slate-600 dark:text-slate-300">{r.note}</p>}
                      </li>
                    ))}
                  </ul>
                )}
                {can("payments.refund") && (
                  <div className="pt-1">
                    <button type="button" onClick={() => setRefunding(true)} disabled={!refundable} className={`${smallButton} py-1.5`} data-testid="order-refund" title={refundable ? undefined : refundBlockedReason}>
                      {bn ? "রিফান্ড করুন" : "Refund"}
                    </button>
                    {!refundable && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{refundBlockedReason}</p>}
                  </div>
                )}
              </section>

              <RiskPanel order={order} onUpdated={setOrder} onConflict={load} />

              <section className={`${cardClass} p-5 space-y-2 text-xs`} aria-label="Internal notes">
                <span className="flex items-center gap-1 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                  <StickyNote className="w-3 h-3" /> {bn ? "অভ্যন্তরীণ নোট" : "Internal notes"}
                </span>
                {order.notes.length === 0 && <p className="text-[11px] text-slate-400">{bn ? "এখনও কোনো নোট নেই।" : "No notes yet."}</p>}
                <ul className="space-y-2" data-testid="order-notes">
                  {order.notes.map((n) => (
                    <li key={n.id} className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                      <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{n.body}</p>
                      <p className="text-[10px] text-slate-400 mt-1">{n.staff_name ?? "Staff"} · {formatDate(n.created_at, lang)}</p>
                    </li>
                  ))}
                </ul>
                {can("orders.manage") && (
                  <form onSubmit={saveNote} className="space-y-1.5">
                    <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={2} maxLength={2000} placeholder={bn ? "অভ্যন্তরীণ নোট (কাস্টমার দেখবে না)" : "Add an internal note (never shown to the customer)"} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-emerald-500 resize-none" />
                    <button type="submit" disabled={!noteText.trim() || savingNote} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white disabled:opacity-50">
                      {savingNote ? "..." : bn ? "নোট যোগ করুন" : "Add note"}
                    </button>
                  </form>
                )}
              </section>
            </div>
          </div>
          {refunding && payment && refundableMax && (
            <RefundDialog
              title={bn ? "পেমেন্ট রিফান্ড" : "Refund payment"}
              subtitle={`#${order.order_number}`}
              defaultAmount={refundableMax}
              max={refundableMax}
              onClose={() => setRefunding(false)}
              onSubmit={async (body, key) => {
                await adminRefunds.create(payment.id, body, key);
                setRefunding(false);
                toast.success(bn ? "রিফান্ড রেকর্ড হয়েছে" : "Refund recorded");
                load();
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
