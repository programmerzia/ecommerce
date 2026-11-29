"use client";

/**
 * PackingSlipView: what goes in the parcel and where it goes. No prices (the customer must not see them on a slip that ships with
 * the parcel), but a cash-on-delivery order shows the amount the courier collects.
 *
 * `size="a4"`: a full page with an item checklist. `size="label"`: a compact 100 x 150 mm slip for a label printer.
 * Print rules are inside (`<PrintPage>` sets @page for the size); the page around it is hidden when printing (see the admin layout).
 * Store details come from lib/store-info.ts.
 */

import React from "react";
import { formatDate } from "@/lib/formatters";
import { formatMoney, localPhone, orderItemName, orderItemVariant, paymentMethodLabel, placeName, type AdminOrderDetail, type OrderDetail } from "@/lib/api";
import { useStoreInfo } from "@/context/StoreSettingsContext";

export type PrintSize = "a4" | "label";

/** Sets the paper size for the browser's print dialog. Render once per printed view. */
export function PrintPage({ size }: { size: PrintSize }) {
  const css = size === "label" ? "@page { size: 100mm 150mm; margin: 4mm; }" : "@page { size: A4; margin: 12mm; }";
  return <style>{`${css} @media print { html, body { background: #fff !important; } }`}</style>;
}

/** The amount a courier collects: the grand total for cash on delivery that is not yet paid, else nothing. */
export function codToCollect(order: Pick<OrderDetail, "payment_method" | "payment_status" | "grand_total">) {
  return order.payment_method === "cod" && order.payment_status !== "paid" ? order.grand_total : null;
}

export function PackingSlipView({ order, size = "a4" }: { order: AdminOrderDetail | OrderDetail; size?: PrintSize }) {
  const store = useStoreInfo();
  const cod = codToCollect(order);
  const note = "customer_note" in order ? order.customer_note : (order as OrderDetail).note;
  const label = size === "label";

  return (
    <div className={`bg-white text-black ${label ? "p-3 text-[11px] w-[100mm]" : "p-8 text-xs max-w-[210mm]"} mx-auto border border-slate-200 print:border-0 print:p-0 space-y-3`} data-testid="packing-slip">
      <PrintPage size={size} />
      <div className="flex items-start justify-between gap-3 border-b border-black pb-2">
        <div>
          <p className={`${label ? "text-sm" : "text-lg"} font-black tracking-tight`}>{store.name}</p>
          {!label && <p>{[store.address, store.phone].filter(Boolean).join(" · ")}</p>}
        </div>
        <div className="text-right">
          <p className="uppercase font-bold tracking-wider text-[10px]">{label ? "Packing" : "Packing slip"}</p>
          <p className={`${label ? "text-sm" : "text-base"} font-mono font-black`}>{order.order_number}</p>
          <p className="font-mono">{formatDate(order.placed_at, "en")}</p>
        </div>
      </div>

      <div className="space-y-0.5">
        <p className="uppercase font-bold tracking-wider text-[10px]">Ship to</p>
        <p className={`${label ? "text-sm" : "text-base"} font-black`}>{order.address.recipient_name}</p>
        <p className={`font-mono font-bold ${label ? "text-sm" : "text-sm"}`}>{localPhone(order.address.phone)}</p>
        <p className="leading-snug">
          {order.address.address_line}
          {order.address.landmark ? ` (${order.address.landmark})` : ""}
          <br />
          {placeName(order.address.upazila, "en")}, {placeName(order.address.district, "en")}, {placeName(order.address.division, "en")}
        </p>
      </div>

      {cod ? (
        <div className="border-2 border-black px-3 py-2 flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[10px]">Collect cash on delivery</span>
          <span className={`${label ? "text-lg" : "text-xl"} font-black font-mono`}>{formatMoney(cod, "en")}</span>
        </div>
      ) : (
        <p className="font-bold uppercase tracking-wider text-[10px]">Prepaid · {paymentMethodLabel(order.payment_method, "en")} · nothing to collect</p>
      )}

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-black text-left uppercase text-[10px] tracking-wider">
            {!label && <th className="py-1 w-6" aria-label="Packed" />}
            <th className="py-1">Item</th>
            <th className="py-1 font-mono">SKU</th>
            <th className="py-1 text-center w-10">Qty</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} className="border-b border-slate-300 align-top">
              {!label && (
                <td className="py-1.5">
                  <span className="inline-block w-3.5 h-3.5 border border-black" />
                </td>
              )}
              <td className="py-1.5">
                <span className="font-bold">{orderItemName(item, "en")}</span>
                {orderItemVariant(item, "en") && <span className="block text-[10px]">{orderItemVariant(item, "en")}</span>}
              </td>
              <td className="py-1.5 font-mono text-[10px]">{item.sku}</td>
              <td className="py-1.5 text-center font-mono font-black">{item.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="font-bold">
        {order.item_count} item(s) · {order.delivery_zone_code.replace(/_/g, " ")}
      </p>
      {note && (
        <p className="border border-dashed border-black px-2 py-1">
          <span className="font-bold">Customer note:</span> {note}
        </p>
      )}
      {!label && <p className="text-[10px] pt-2">Packed by: ____________________ &nbsp; Checked by: ____________________</p>}
    </div>
  );
}
