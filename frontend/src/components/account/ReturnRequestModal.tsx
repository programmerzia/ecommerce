"use client";

import React, { useState } from "react";
import { X, Upload, CheckCircle2, AlertTriangle, ShieldCheck, Camera } from "lucide-react";
import { Order, OrderItem } from "@/types";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";

interface ReturnRequestModalProps {
  order: Order;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const RETURN_REASONS = [
  { id: "defective", labelEn: "Defective / Damaged on Arrival", labelBn: "পণ্যটি ভাঙা বা নষ্ট অবস্থায় পেয়েছি" },
  { id: "wrong_item", labelEn: "Wrong Item / Size Delivered", labelBn: "ভুল পণ্য অথবা ভুল সাইজ ডেলিভারি হয়েছে" },
  { id: "not_as_described", labelEn: "Product Not as Described / Missing Parts", labelBn: "বর্ণনার সাথে পণ্যের মিল নেই" },
  { id: "quality_issue", labelEn: "Authenticity or Quality Issue", labelBn: "পণ্যের মান বা আসল পণ্য নিয়ে সন্দেহ" },
  { id: "changed_mind", labelEn: "Unopened / Changed Mind (7-Day Policy)", labelBn: "আনওপেনড প্যাকেট / প্রয়োজন নেই" },
];

export function ReturnRequestModal({ order, isOpen, onClose, onSuccess }: ReturnRequestModalProps) {
  const { updateOrderStatus } = useOrders();
  const { language } = useLocale();

  const [selectedItemSku, setSelectedItemSku] = useState<string>(order.items[0]?.sku || "");
  const [reason, setReason] = useState<string>(RETURN_REASONS[0].id);
  const [notes, setNotes] = useState<string>("");
  const [simulatedFiles, setSimulatedFiles] = useState<string[]>([
    "damage_box_photo.jpg",
    "serial_number_sticker.jpg"
  ]);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const reasonLabel = RETURN_REASONS.find(r => r.id === reason)?.labelEn || reason;
    const item = order.items.find(i => i.sku === selectedItemSku);
    const itemName = item ? item.nameEn : "Item";

    const returnLog = `Return requested for "${itemName}" (${selectedItemSku}). Reason: ${reasonLabel}. Notes: ${notes || "None"}. Attached 2 inspection photos.`;

    updateOrderStatus(order.id, "Return Requested", returnLog);
    setIsSubmitted(true);
    setTimeout(() => {
      if (onSuccess) onSuccess();
      onClose();
      setIsSubmitted(false);
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              7-Day Guaranteed Return Policy
            </span>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              {language === "bn" ? "পণ্য রিটার্ন বা রিফান্ড আবেদন" : "Submit Return Request"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              Order: #{order.orderNumber}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSubmitted ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-black text-slate-900 dark:text-white">
              {language === "bn" ? "আবেদন সফলভাবে গ্রহণ করা হয়েছে" : "Return Request Lodged!"}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {language === "bn"
                ? "আমাদের কাস্টমার কেয়ার টিম ২৪ ঘণ্টার মধ্যে পার্সেল পিকআপের সময়সূচী নিশ্চিত করতে যোগাযোগ করবে।"
                : "Our QC logistics team will review your photos and arrange a pickup within 24-48 hours. Reverse pickup is free for defective items."}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
            {/* Guarantee Policy Badge */}
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 p-3 rounded-xl flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-emerald-800 dark:text-emerald-300 text-[11px] leading-relaxed">
                Eligible under Bangladesh Consumer Protection Regulations. Products must retain original packaging, barcodes, and tags.
              </p>
            </div>

            {/* Select Item to Return */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-800 dark:text-slate-200">
                {language === "bn" ? "কোন পণ্যটি রিটার্ন করতে চান? *" : "Select Item to Return *"}
              </label>
              <div className="space-y-2">
                {order.items.map((item) => (
                  <label
                    key={item.sku}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                      selectedItemSku === item.sku
                        ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 ring-1 ring-emerald-600"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="returnItem"
                        checked={selectedItemSku === item.sku}
                        onChange={() => setSelectedItemSku(item.sku)}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{language === "bn" ? item.nameBn : item.nameEn}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">SKU: {item.sku} • Qty: {item.quantity}</p>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Return Reason Dropdown */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-800 dark:text-slate-200">
                {language === "bn" ? "রিটার্নের কারণ *" : "Reason for Return *"}
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {RETURN_REASONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {language === "bn" ? r.labelBn : r.labelEn}
                  </option>
                ))}
              </select>
            </div>

            {/* Details Textarea */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-800 dark:text-slate-200">
                {language === "bn" ? "বিস্তারিত বিবরণ" : "Additional Comments / Defect Description"}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Explain the defect, missing parts, or reasons for return..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            {/* Photo Upload Simulation Dropzone */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-800 dark:text-slate-200">
                {language === "bn" ? "প্রমাণস্বরূপ ছবি সংযুক্ত করুন (প্রয়োজনীয়)" : "Attach Inspection Photos (Recommended)"}
              </label>
              <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3 bg-slate-50 dark:bg-slate-800/60 text-center hover:bg-slate-100/50 dark:hover:bg-slate-800 transition cursor-pointer">
                <Camera className="w-5 h-5 text-slate-400 dark:text-slate-500 mx-auto mb-1" />
                <p className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold">
                  Tap to upload photos of product, packaging & serial number
                </p>
                <div className="flex items-center justify-center gap-2 mt-2">
                  {simulatedFiles.map((file, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded text-[10px] font-mono text-slate-700 dark:text-slate-300"
                    >
                      <Upload className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                      {file}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition"
              >
                {language === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition shadow-sm active:scale-95"
              >
                {language === "bn" ? "আবেদন জমা দিন" : "Submit Request"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
