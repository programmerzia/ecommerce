"use client";

import React, { useState } from "react";
import { X, Truck, CheckCircle2, ShieldCheck, ExternalLink, ArrowRight } from "lucide-react";
import { Order } from "@/types";
import { useOrders } from "@/context/OrderContext";
import { formatPrice } from "@/lib/formatters";
import { MOCK_COURIERS } from "@/data/mock-couriers";

interface CourierBookingModalProps {
  order: Order;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function CourierBookingModal({
  order,
  isOpen,
  onClose,
  onSuccess,
}: CourierBookingModalProps) {
  const { updateOrderStatus } = useOrders();

  const [selectedCourierId, setSelectedCourierId] = useState<string>("courier-1");
  const [weightKg, setWeightKg] = useState<number>(0.5);
  const [packageType, setPackageType] = useState<string>("Standard Box");
  const [specialInstructions, setSpecialInstructions] = useState<string>("Handle with care, call customer before delivery.");
  const [isBooking, setIsBooking] = useState(false);
  const [bookedConsignment, setBookedConsignment] = useState<{
    id: string;
    courier: string;
    trackingUrl: string;
  } | null>(null);

  if (!isOpen) return null;

  const courier = MOCK_COURIERS.find((c) => c.id === selectedCourierId) || MOCK_COURIERS[0];
  const isInsideDhaka = order.address.deliveryZone === "inside_dhaka";
  const baseCourierFee = isInsideDhaka ? courier.standardRateDhaka : courier.standardRateOutside;
  const isCod = order.paymentMethod === "cod";
  const codAmountToCollect = isCod ? order.grandTotal : 0;
  const codCharge = isCod ? Math.round((codAmountToCollect * courier.codFeePercent) / 100) : 0;

  const handleConfirmBooking = () => {
    setIsBooking(true);

    setTimeout(() => {
      const codePrefix = courier.code === "pathao" ? "PTH" : courier.code === "redx" ? "RDX" : "ST";
      const randomNum = Math.floor(100000 + Math.random() * 900000);
      const consignmentId = `${codePrefix}-${randomNum}`;
      const trackingUrl =
        courier.code === "pathao"
          ? `https://pathao.com/courier/track/${consignmentId}`
          : courier.code === "redx"
          ? `https://redx.com.bd/track/${consignmentId}`
          : `https://steadfast.com.bd/t/${consignmentId}`;

      updateOrderStatus(
        order.id,
        "Shipped",
        `Consignment booked with ${courier.name}. Consignment ID: ${consignmentId}. COD Collection: ৳${codAmountToCollect}`,
        {
          name: courier.name,
          consignmentId,
          trackingUrl,
        }
      );

      setBookedConsignment({
        id: consignmentId,
        courier: courier.name,
        trackingUrl,
      });
      setIsBooking(false);

      setTimeout(() => {
        if (onSuccess) onSuccess();
        onClose();
        setBookedConsignment(null);
      }, 1800);
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-slate-900">
                Book Courier Consignment (API Sandbox)
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                Order #{order.orderNumber} • Destination: {order.address.district}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {bookedConsignment ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-lg font-black text-slate-900">Consignment Successfully Created!</h4>
              <p className="text-xs text-slate-500 mt-1">
                Fulfillment partner: <strong>{bookedConsignment.courier}</strong>
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 max-w-sm mx-auto text-xs space-y-1">
              <p className="text-[10px] text-slate-400 uppercase font-bold">Consignment Tracking ID</p>
              <p className="font-mono text-base font-black text-emerald-600">{bookedConsignment.id}</p>
              <p className="text-[11px] text-slate-500 pt-1">
                Status automatically updated to <strong>Shipped</strong>.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4 text-xs">
            {/* Courier Selection Cards */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-800">Select Logistics Carrier *</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {MOCK_COURIERS.map((c) => {
                  const isSelected = selectedCourierId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCourierId(c.id)}
                      className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                        isSelected
                          ? "border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div>
                        <p className="font-bold text-slate-900 text-xs">{c.name}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {c.code === "steadfast"
                            ? "Best outside Dhaka"
                            : c.code === "pathao"
                            ? "Fastest in Dhaka"
                            : "Standard transit"}
                        </p>
                      </div>
                      <p className="text-[11px] font-mono font-bold text-slate-700 mt-2">
                        ৳{isInsideDhaka ? c.standardRateDhaka : c.standardRateOutside} flat
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recipient Snapshot */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1 text-slate-700">
              <div className="flex items-center justify-between text-slate-900 font-bold">
                <span>{order.address.fullName}</span>
                <span className="font-mono">{order.address.phone}</span>
              </div>
              <p className="text-[11px] text-slate-500">
                {order.address.streetAddress}, {order.address.upazila}, {order.address.district}
              </p>
              <div className="flex items-center gap-3 pt-1 text-[11px]">
                <span className="bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-600 font-medium">
                  Zone: {isInsideDhaka ? "Inside Dhaka" : "Outside Dhaka"}
                </span>
                <span className="bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-600 font-medium">
                  Payment: {order.paymentMethod.toUpperCase()} ({order.paymentStatus})
                </span>
              </div>
            </div>

            {/* Consignment Attributes */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Parcel Weight (Kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(parseFloat(e.target.value) || 0.5)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Packaging Type
                </label>
                <select
                  value={packageType}
                  onChange={(e) => setPackageType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option>Standard Box</option>
                  <option>Bubble Flyer</option>
                  <option>Document Envelope</option>
                  <option>Fragile Electronics Crate</option>
                </select>
              </div>
            </div>

            {/* Financial Summary Strip */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>Cash on Delivery to Collect:</span>
                <strong className="font-mono text-slate-900">
                  {isCod ? formatPrice(codAmountToCollect) : "৳0 (Paid Online)"}
                </strong>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Courier Freight Charge:</span>
                <span className="font-mono">৳{baseCourierFee}</span>
              </div>
              {isCod && (
                <div className="flex justify-between text-slate-600">
                  <span>COD Processing Fee ({courier.codFeePercent}%):</span>
                  <span className="font-mono">৳{codCharge}</span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-slate-600 font-bold hover:bg-slate-100 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBooking}
                disabled={isBooking}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white font-bold rounded-xl transition shadow-sm active:scale-95 flex items-center gap-2"
              >
                <Truck className="w-4 h-4" />
                <span>{isBooking ? "Calling Carrier API..." : "Generate Consignment & Ship"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
