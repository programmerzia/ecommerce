"use client";

import React from "react";
import { BookMarked } from "lucide-react";
import { addressArea, addressLabelText, type SavedAddress } from "@/lib/api";
import { useLocale } from "@/context/LocaleContext";

/** The signed-in customer's saved addresses as radio cards above the address form. An area we no longer serve is disabled with its reason. */
export function SavedAddressPicker({ addresses, selectedId, onSelect }: { addresses: SavedAddress[]; selectedId: string | null; onSelect: (address: SavedAddress | null) => void }) {
  const { language } = useLocale();
  const bn = language === "bn";
  return (
    <fieldset className="space-y-2 pb-4 mb-4 border-b border-slate-200 dark:border-slate-800" data-testid="saved-address-picker">
      <legend className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white mb-2">
        <BookMarked className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        {bn ? "সংরক্ষিত ঠিকানা থেকে বেছে নিন" : "Deliver to a saved address"}
      </legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {addresses.map((a) => {
          const selected = selectedId === a.id;
          return (
            <label
              key={a.id}
              className={`rounded-xl border p-3 text-xs space-y-0.5 transition ${a.serviceable ? "cursor-pointer" : "cursor-not-allowed opacity-60"} ${selected ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20" : "border-slate-200 dark:border-slate-700 hover:border-emerald-400"}`}
              data-testid="saved-address-option"
            >
              <span className="flex items-center gap-2">
                <input type="radio" name="saved-address" checked={selected} disabled={!a.serviceable} onChange={() => onSelect(a)} className="accent-emerald-600" />
                <span className="font-extrabold text-slate-900 dark:text-white">{addressLabelText(a.label, language)}</span>
                {a.is_default && <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">{bn ? "ডিফল্ট" : "Default"}</span>}
              </span>
              <span className="block text-slate-700 dark:text-slate-300 pl-6">{a.address_line}</span>
              <span className="block text-slate-500 dark:text-slate-400 pl-6">{addressArea(a, language) || "-"}</span>
              {!a.serviceable && <span className="block pl-6 text-amber-700 dark:text-amber-300 font-semibold">{bn ? "এই এলাকায় এখন ডেলিভারি বন্ধ" : "We do not deliver to this area now"}</span>}
            </label>
          );
        })}
        <label className={`rounded-xl border p-3 text-xs cursor-pointer flex items-center gap-2 ${selectedId === null ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20" : "border-slate-200 dark:border-slate-700 hover:border-emerald-400"}`}>
          <input type="radio" name="saved-address" checked={selectedId === null} onChange={() => onSelect(null)} className="accent-emerald-600" />
          <span className="font-bold text-slate-800 dark:text-slate-200">{bn ? "অন্য ঠিকানা ব্যবহার করুন" : "Use a different address"}</span>
        </label>
      </div>
    </fieldset>
  );
}
