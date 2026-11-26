"use client";

import React, { useState, useEffect } from "react";
import { MapPin, CheckCircle2, AlertCircle } from "lucide-react";
import { ApiError, ApiLocation, DeliveryQuote, formatMoney, locations } from "@/lib/api";
import { Address } from "@/types";
import { useLocale } from "@/context/LocaleContext";
import { etaLabel, locationName, pickDefaultId } from "./address-logic";

interface AddressCascaderProps {
  address: Address;
  onChange: (updated: Address) => void;
  /** The server's answer for the selected upazila, or null while loading / when we do not deliver there. */
  onDeliveryQuote: (quote: DeliveryQuote | null) => void;
}

export function AddressCascader({
  address,
  onChange,
  onDeliveryQuote,
}: AddressCascaderProps) {
  const { language } = useLocale();

  const [divisions, setDivisions] = useState<ApiLocation[]>([]);
  const [districts, setDistricts] = useState<ApiLocation[]>([]);
  const [upazilas, setUpazilas] = useState<ApiLocation[]>([]);
  const [divisionId, setDivisionId] = useState<number | null>(null);
  const [districtId, setDistrictId] = useState<number | null>(null);
  const [upazilaId, setUpazilaId] = useState<number | null>(null);
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // Division -> district -> upazila lists. Each level preselects a default so the form is always complete.
  useEffect(() => {
    let cancelled = false;
    locations
      .divisions()
      .then((list) => {
        if (cancelled) return;
        setDivisions(list);
        setDivisionId(pickDefaultId(list, "Dhaka"));
      })
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (divisionId === null) return;
    let cancelled = false;
    locations
      .districts(divisionId)
      .then((list) => {
        if (cancelled) return;
        setDistricts(list);
        setDistrictId(pickDefaultId(list, "Dhaka"));
      })
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, [divisionId]);

  useEffect(() => {
    if (districtId === null) return;
    let cancelled = false;
    locations
      .upazilas(districtId)
      .then((list) => {
        if (cancelled) return;
        setUpazilas(list);
        setUpazilaId(pickDefaultId(list));
      })
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, [districtId]);

  // Fee, ETA, COD availability and zone are the server's answer for the chosen upazila.
  useEffect(() => {
    setQuote(null);
    setUnavailable(false);
    onDeliveryQuote(null);
    if (upazilaId === null) return;
    let cancelled = false;
    locations
      .calculateDelivery(upazilaId)
      .then((result) => {
        if (cancelled) return;
        setQuote(result);
        onDeliveryQuote(result);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.code === "LOCATION_NOT_SERVICEABLE") setUnavailable(true);
        else setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [upazilaId]);

  // Keep the Address (ids, names, zone) in step with the selection.
  useEffect(() => {
    const division = divisions.find((d) => d.id === divisionId);
    const district = districts.find((d) => d.id === districtId);
    const upazila = upazilas.find((u) => u.id === upazilaId);
    if (!division || !district || !upazila) return;
    onChange({
      ...address,
      divisionId: division.id,
      districtId: district.id,
      upazilaId: upazila.id,
      division: division.name_en,
      district: district.name_en,
      upazila: upazila.name_en,
      deliveryZone: quote?.zone.code ?? address.deliveryZone,
    });
  }, [divisions, districts, upazilas, divisionId, districtId, upazilaId, quote]);

  // Clearing the lower levels immediately stops the form offering districts of the previous division.
  const handleDivisionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setDistricts([]);
    setUpazilas([]);
    setDistrictId(null);
    setUpazilaId(null);
    setDivisionId(Number(e.target.value));
  };

  const handleDistrictChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setUpazilas([]);
    setUpazilaId(null);
    setDistrictId(Number(e.target.value));
  };

  const handleUpazilaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setUpazilaId(Number(e.target.value));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
          {language === "bn" ? "ডেলিভারি ঠিকানা ও এলাকা" : "Delivery Address & Zone"}
        </h4>
      </div>

      {/* 3-Tier Cascading Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Division */}
        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
            {language === "bn" ? "বিভাগ" : "Division"} <span className="text-red-500">*</span>
          </label>
          <select
            value={divisionId ?? ""}
            onChange={handleDivisionChange}
            className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-medium cursor-pointer text-slate-900 dark:text-white"
          >
            {divisions.map((div) => (
              <option key={div.id} value={div.id} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                {locationName(div, language)}
              </option>
            ))}
          </select>
        </div>

        {/* District */}
        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
            {language === "bn" ? "জেলা" : "District"} <span className="text-red-500">*</span>
          </label>
          <select
            value={districtId ?? ""}
            onChange={handleDistrictChange}
            className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-medium cursor-pointer text-slate-900 dark:text-white"
          >
            {districts.map((dist) => (
              <option key={dist.id} value={dist.id} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                {locationName(dist, language)}
              </option>
            ))}
          </select>
        </div>

        {/* Upazila / Thana */}
        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
            {language === "bn" ? "উপজেলা / থানা" : "Upazila / Thana"} <span className="text-red-500">*</span>
          </label>
          <select
            value={upazilaId ?? ""}
            onChange={handleUpazilaChange}
            className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-medium cursor-pointer text-slate-900 dark:text-white"
          >
            {upazilas.map((up) => (
              <option key={up.id} value={up.id} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                {locationName(up, language)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Street Address Details */}
      <div>
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
          {language === "bn" ? "বিস্তারিত ঠিকানা (বাড়ি, রোড, এলাকা)" : "Detailed Street Address (House, Road, Area)"} <span className="text-red-500">*</span>
        </label>
        <textarea
          required
          rows={2}
          value={address.streetAddress}
          onChange={(e) => onChange({ ...address, streetAddress: e.target.value })}
          placeholder={language === "bn" ? "যেমন: বাড়ি ১২, রোড ৪, ব্লক সি, ধানমন্ডি" : "e.g. House 42, Road 7/A, Dhanmondi R/A"}
          className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none text-slate-900 dark:text-white"
        />
      </div>

      {/* Zone Status Notice: everything shown here comes from /delivery/calculate */}
      {unavailable ? (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-300 p-2.5 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {language === "bn"
              ? "দুঃখিত, এই এলাকায় এখনো ডেলিভারি দেওয়া হয় না।"
              : "Sorry, we do not deliver to this area yet."}
          </span>
        </div>
      ) : loadFailed ? (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-300 p-2.5 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {language === "bn"
              ? "ডেলিভারি তথ্য লোড করা যায়নি। পৃষ্ঠাটি রিফ্রেশ করুন।"
              : "Could not load delivery details. Refresh the page and try again."}
          </span>
        </div>
      ) : quote ? (
        <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 p-2.5 rounded-xl text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {language === "bn" ? quote.zone.name_bn : quote.zone.name_en} ({etaLabel(quote.eta_days, language)})
              {!quote.cod_available && (language === "bn" ? " · ক্যাশ অন ডেলিভারি নেই" : " · Cash on delivery not available")}
            </span>
          </div>
          <span className="font-bold font-mono">{formatMoney(quote.delivery_charge, language)}</span>
        </div>
      ) : null}
    </div>
  );
}
