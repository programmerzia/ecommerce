"use client";

import React, { useRef, useState } from "react";
import { AlertTriangle, ExternalLink, RefreshCw, Truck, X } from "lucide-react";
import { useStaff } from "@/context/StaffContext";
import { useToast } from "@/components/common/ToastProvider";
import { formatDate } from "@/lib/formatters";
import {
  adminShipments,
  ApiError,
  buildBookShipmentInput,
  canBookShipment,
  classifyShipmentError,
  CONFIRMED_SHIPMENT_MOVES,
  createAttemptKeys,
  formatMoney,
  legalShipmentMoves,
  shipmentFailureText,
  shipmentMoveLabel,
  shipmentMoveWarning,
  shipmentStatusLabel,
  SUGGESTED_COURIERS,
  type AdminOrderDetail,
  type AdminShipment,
  type ShipmentMove,
} from "@/lib/api";

interface ShipmentSectionProps {
  order: AdminOrderDetail;
  /** Re-read the order from the server (the modal does it now and once more a moment later). */
  onRefetch: () => void;
}

const inputClass = "w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-emerald-500";
const labelClass = "block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1";

const MOVE_STYLE: Record<ShipmentMove, string> = {
  "pickup-requested": "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200",
  "picked-up": "bg-blue-600 text-white",
  "in-transit": "bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30",
  "out-for-delivery": "bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30",
  delivered: "bg-emerald-600 text-white",
  "delivery-failed": "bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30",
  returned: "bg-purple-50 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30",
  cancel: "bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30",
};

/** The "Logistics Dispatch" block of the admin order: the booking form, or the shipment with its moves. */
export function ShipmentSection({ order, onRefetch }: ShipmentSectionProps) {
  const { can } = useStaff();
  const toast = useToast();
  const [booking, setBooking] = useState(false);
  const [confirming, setConfirming] = useState<{ shipment: AdminShipment; move: ShipmentMove } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const canView = can("shipments.view") || can("shipments.manage");
  const canManage = can("shipments.manage");
  const live = order.shipments.filter((s) => s.status !== "cancelled");
  const past = order.shipments.filter((s) => s.status === "cancelled");
  const bookable = canBookShipment(order.status, order.shipments, can);

  const run = async (shipment: AdminShipment, move: ShipmentMove, note?: string): Promise<boolean> => {
    setBusy(`${shipment.id}:${move}`);
    try {
      const res = await adminShipments.move(shipment.id, move, note);
      toast.success(`Shipment ${shipmentStatusLabel(res.status, "en").toLowerCase()}`);
      onRefetch();
      return true;
    } catch (e) {
      const failure = classifyShipmentError(e);
      toast.error(failure.kind === "other" ? e : new ApiError("SHIPMENT_FAILED", shipmentFailureText(failure), 409));
      if (failure.kind === "invalid_transition" || failure.kind === "not_found") onRefetch();
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (!canView) return null;

  return (
    <div className="space-y-2" data-testid="shipment-section">
      <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center justify-between">
        <span>Logistics Dispatch</span>
        <button type="button" onClick={onRefetch} className="inline-flex items-center gap-1 normal-case font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white" title="Refresh the order and its shipment" data-testid="shipment-refresh">
          <RefreshCw className="w-3 h-3" /> Refresh
        </button>
      </span>

      {live.length === 0 && (
        <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-2.5">
          <Truck className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>
            {order.status === "confirmed" || order.status === "processing"
              ? "No courier booked yet. Book the parcel in the courier's own panel, then record it here."
              : "A parcel can be booked once the order is confirmed."}
          </span>
        </div>
      )}

      {bookable && (
        <button type="button" onClick={() => setBooking(true)} className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white" data-testid="shipment-book">
          <Truck className="w-3.5 h-3.5" /> Book shipment
        </button>
      )}

      {live.map((s) => (
        <ShipmentCard key={s.id} shipment={s} canManage={canManage} busy={busy} onMove={(move) => (CONFIRMED_SHIPMENT_MOVES.includes(move) ? setConfirming({ shipment: s, move }) : void run(s, move))} />
      ))}

      {past.length > 0 && (
        <details className="text-[11px] text-slate-500 dark:text-slate-400">
          <summary className="cursor-pointer font-bold">Cancelled shipments ({past.length})</summary>
          <ul className="mt-1 space-y-0.5">
            {past.map((s) => (
              <li key={s.id}>{s.courier_name} {s.consignment_id}, cancelled {s.cancelled_at ? formatDate(s.cancelled_at, "en") : ""}</li>
            ))}
          </ul>
        </details>
      )}

      {booking && (
        <BookShipmentDialog
          order={order}
          onClose={() => setBooking(false)}
          onBooked={() => {
            setBooking(false);
            toast.success("Shipment booked");
            onRefetch();
          }}
          onStale={onRefetch}
        />
      )}

      {confirming && (
        <ConfirmMoveDialog
          move={confirming.move}
          shipment={confirming.shipment}
          busy={busy !== null}
          onClose={() => setConfirming(null)}
          onConfirm={async (note) => {
            if (await run(confirming.shipment, confirming.move, note)) setConfirming(null);
          }}
        />
      )}
    </div>
  );
}

function ShipmentCard({ shipment: s, canManage, busy, onMove }: { shipment: AdminShipment; canManage: boolean; busy: string | null; onMove: (move: ShipmentMove) => void }) {
  const moves = canManage ? legalShipmentMoves(s.status) : [];
  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5 text-xs bg-slate-50/60 dark:bg-slate-950/40" data-testid="admin-shipment">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="font-bold text-slate-900 dark:text-white">{s.courier_name}</p>
          <p className="text-slate-500 dark:text-slate-400">
            Consignment <span className="font-mono font-bold text-slate-800 dark:text-slate-200" data-testid="admin-shipment-consignment">{s.consignment_id}</span>
          </p>
          {s.tracking_url && (
            <a href={s.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
              Tracking link <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300" data-testid="admin-shipment-status">
          {shipmentStatusLabel(s.status, "en")}
        </span>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        COD to collect: <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{formatMoney(s.cod_amount, "en")}</span>
        {s.weight_grams ? ` · ${s.weight_grams} g` : ""}
        {s.note ? ` · ${s.note}` : ""}
      </p>

      {moves.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="shipment-moves">
          {moves.map((move) => (
            <button
              key={move}
              type="button"
              onClick={() => onMove(move)}
              disabled={busy !== null}
              className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg disabled:opacity-50 transition ${MOVE_STYLE[move]}`}
              data-testid={`shipment-move-${move}`}
            >
              {busy === `${s.id}:${move}` ? "..." : shipmentMoveLabel(move, "en")}
            </button>
          ))}
        </div>
      )}

      <ol className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-2" data-testid="admin-shipment-events">
        {s.events.map((ev, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
            <div>
              <p className="font-bold text-slate-800 dark:text-slate-200">
                {shipmentStatusLabel(ev.status, "en")} <span className="font-normal text-slate-400 dark:text-slate-500 text-[11px]">{formatDate(ev.occurred_at, "en")}</span>
              </p>
              {ev.message && <p className="text-[11px] text-slate-500 dark:text-slate-400">{ev.message}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ConfirmMoveDialog({ move, shipment, busy, onClose, onConfirm }: { move: ShipmentMove; shipment: AdminShipment; busy: boolean; onClose: () => void; onConfirm: (note?: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Confirm shipment move">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-6 space-y-4 text-slate-900 dark:text-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm">{shipmentMoveLabel(move, "en")}?</h3>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{shipment.courier_name} {shipment.consignment_id}</p>
          </div>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300" data-testid="shipment-confirm-warning">{shipmentMoveWarning(move)}</p>
        <div>
          <label htmlFor="move-note" className={labelClass}>Note (optional, internal)</label>
          <input id="move-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={inputClass} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-xs font-bold px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800">Back</button>
          <button type="button" disabled={busy} onClick={() => onConfirm(note)} className="text-xs font-bold px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white" data-testid="shipment-confirm">
            {busy ? "..." : `Yes, mark ${shipmentMoveLabel(move, "en").toLowerCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function BookShipmentDialog({ order, onClose, onBooked, onStale }: { order: AdminOrderDetail; onClose: () => void; onBooked: () => void; onStale: () => void }) {
  const [form, setForm] = useState({ courierName: "", consignmentId: "", trackingUrl: "", codText: "", weightText: "", note: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const keys = useRef(createAttemptKeys());

  // What the server will use when the COD field is left empty: the payment amount while it is unpaid, else nothing.
  const due = order.payment && order.payment.status !== "paid" ? formatMoney(order.payment.amount, "en") : formatMoney({ amount: 0, currency: "BDT" }, "en");
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const check = buildBookShipmentInput(form);
    setErrors(check.errors as Record<string, string>);
    setFormError(null);
    if (!check.input) return;
    setBusy(true);
    try {
      await adminShipments.book(order.id, check.input, keys.current.keyFor(check.input));
      onBooked();
    } catch (err) {
      const failure = classifyShipmentError(err);
      if (failure.kind === "validation") setErrors(failure.fields);
      else setFormError(shipmentFailureText(failure));
      if (failure.kind === "not_shippable" || failure.kind === "already_exists") onStale();
    } finally {
      setBusy(false);
    }
  };

  const err = (field: string) => errors[field] && <p className="text-[11px] text-red-600 dark:text-red-400 mt-1" data-testid={`error-${field}`}>{errors[field]}</p>;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-label="Book shipment">
      <form onSubmit={submit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg my-6 p-6 space-y-4 text-slate-900 dark:text-slate-100" data-testid="book-shipment-form">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-bold text-sm">Record courier booking</h3>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">#{order.order_number}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"><X className="w-4 h-4" /></button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">Book the parcel in the courier&apos;s own panel first, then enter its details here. Nothing is sent to the courier from this form.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ship-courier" className={labelClass}>Courier name *</label>
            <input id="ship-courier" list="courier-suggestions" value={form.courierName} onChange={set("courierName")} maxLength={100} className={inputClass} placeholder="e.g. Steadfast" autoFocus data-testid="ship-courier" />
            <datalist id="courier-suggestions">{SUGGESTED_COURIERS.map((c) => <option key={c} value={c} />)}</datalist>
            {err("courier_name")}
          </div>
          <div>
            <label htmlFor="ship-consignment" className={labelClass}>Consignment id *</label>
            <input id="ship-consignment" value={form.consignmentId} onChange={set("consignmentId")} maxLength={100} className={`${inputClass} font-mono`} data-testid="ship-consignment" />
            {err("consignment_id")}
          </div>
        </div>

        <div>
          <label htmlFor="ship-url" className={labelClass}>Tracking URL (optional)</label>
          <input id="ship-url" value={form.trackingUrl} onChange={set("trackingUrl")} maxLength={500} className={inputClass} placeholder="https://" data-testid="ship-url" />
          {err("tracking_url")}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ship-cod" className={labelClass}>COD amount, taka (optional)</label>
            <input id="ship-cod" value={form.codText} onChange={set("codText")} inputMode="decimal" className={`${inputClass} font-mono`} placeholder={`Leave empty for ${due}`} data-testid="ship-cod" />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Due on this order: <span className="font-mono font-bold">{due}</span>. Leave empty to use it.</p>
            {err("cod_amount")}
          </div>
          <div>
            <label htmlFor="ship-weight" className={labelClass}>Weight in grams (optional)</label>
            <input id="ship-weight" value={form.weightText} onChange={set("weightText")} inputMode="numeric" className={`${inputClass} font-mono`} />
            {err("weight_grams")}
          </div>
        </div>

        <div>
          <label htmlFor="ship-note" className={labelClass}>Internal note (optional)</label>
          <input id="ship-note" value={form.note} onChange={set("note")} maxLength={500} className={inputClass} />
          {err("note")}
        </div>

        {formError && <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl px-3 py-2" data-testid="book-error">{formError}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-xs font-bold px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800">Cancel</button>
          <button type="submit" disabled={busy} className="text-xs font-bold px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white" data-testid="book-submit">
            {busy ? "Saving..." : "Save shipment"}
          </button>
        </div>
      </form>
    </div>
  );
}
