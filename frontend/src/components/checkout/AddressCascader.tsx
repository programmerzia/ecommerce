"use client";

import React, { useState, useEffect, useRef } from "react";
import { MapPin, AlertCircle } from "lucide-react";
import { ApiLocation, locations } from "@/lib/api";
import { Address } from "@/types";
import { useLocale } from "@/context/LocaleContext";
import { locationName, pickDefaultId } from "./address-logic";

interface AddressCascaderProps {
  address: Address;
  onChange: (updated: Address) => void;
  /** Server validation message for the street address, shown under the field. */
  addressError?: string;
  /**
   * Areas to start on instead of the Dhaka defaults (a saved address). Read on mount only: change the component's `key`
   * to start over from another address.
   */
  initial?: { divisionId: number; districtId: number; upazilaId: number };
  /** Hide the "Delivery Address & Zone" heading (the address dialog has its own title). */
  hideHeading?: boolean;
  /** Fee, ETA and COD for the chosen upazila come from the checkout quote, which the page shows. */
}

export function AddressCascader({
  address,
  onChange,
  addressError,
  initial,
  hideHeading = false,
}: AddressCascaderProps) {
  const { language } = useLocale();
  // Each level takes its starting value from `initial` once, then falls back to the usual defaults.
  const start = useRef(initial ? { district: initial.districtId, upazila: initial.upazilaId } : {});

  const [divisions, setDivisions] = useState<ApiLocation[]>([]);
  const [districts, setDistricts] = useState<ApiLocation[]>([]);
  const [upazilas, setUpazilas] = useState<ApiLocation[]>([]);
  const [divisionId, setDivisionId] = useState<number | null>(initial?.divisionId ?? null);
  const [districtId, setDistrictId] = useState<number | null>(null);
  const [upazilaId, setUpazilaId] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  // Division -> district -> upazila lists. Each level preselects a default so the form is always complete.
  useEffect(() => {
    let cancelled = false;
    locations
      .divisions()
      .then((list) => {
        if (cancelled) return;
        setDivisions(list);
        setDivisionId((current) => current ?? pickDefaultId(list, "Dhaka"));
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
        const wanted = start.current.district;
        start.current.district = undefined;
        setDistrictId(wanted !== undefined && list.some((d) => d.id === wanted) ? wanted : pickDefaultId(list, "Dhaka"));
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
        const wanted = start.current.upazila;
        start.current.upazila = undefined;
        setUpazilaId(wanted !== undefined && list.some((u) => u.id === wanted) ? wanted : pickDefaultId(list));
      })
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, [districtId]);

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
    });
  }, [divisions, districts, upazilas, divisionId, districtId, upazilaId]);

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
      {!hideHeading && (
        <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {language === "bn" ? "ডেলিভারি ঠিকানা ও এলাকা" : "Delivery Address & Zone"}
          </h4>
        </div>
      )}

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
        {addressError && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1" role="alert">{addressError}</p>}
      </div>

      {loadFailed && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-300 p-2.5 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {language === "bn"
              ? "এলাকার তালিকা লোড করা যায়নি। পৃষ্ঠাটি রিফ্রেশ করুন।"
              : "Could not load the area list. Refresh the page and try again."}
          </span>
        </div>
      )}
    </div>
  );
}
