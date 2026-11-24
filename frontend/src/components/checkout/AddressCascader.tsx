"use client";

import React, { useState, useEffect } from "react";
import { MapPin, Building, Home, CheckCircle2 } from "lucide-react";
import {
  BANGLADESH_DIVISIONS,
  getDistrictsByDivision,
  getUpazilasByDistrict,
  calculateDeliveryFee,
} from "@/data/bangladesh-locations";
import { Address } from "@/types";
import { useLocale } from "@/context/LocaleContext";

interface AddressCascaderProps {
  address: Address;
  onChange: (updated: Address) => void;
  onDeliveryFeeChange: (fee: number) => void;
}

export function AddressCascader({
  address,
  onChange,
  onDeliveryFeeChange,
}: AddressCascaderProps) {
  const { language } = useLocale();

  const [selectedDivision, setSelectedDivision] = useState<string>("dhaka");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("dhaka-city");
  const [selectedUpazila, setSelectedUpazila] = useState<string>("dhanmondi");

  // Get filtered lists
  const districts = getDistrictsByDivision(selectedDivision);
  const upazilas = getUpazilasByDistrict(selectedDistrict);

  // Trigger delivery fee update on district change
  useEffect(() => {
    const fee = calculateDeliveryFee(selectedDistrict);
    onDeliveryFeeChange(fee);

    const divisionObj = BANGLADESH_DIVISIONS.find((d) => d.id === selectedDivision);
    const districtObj = districts.find((d) => d.id === selectedDistrict);
    const upazilaObj = upazilas.find((u) => u.id === selectedUpazila);

    onChange({
      ...address,
      division: divisionObj ? divisionObj.nameEn : selectedDivision,
      district: districtObj ? districtObj.nameEn : selectedDistrict,
      upazila: upazilaObj ? upazilaObj.nameEn : selectedUpazila,
      deliveryZone: selectedDistrict === "dhaka-city" ? "inside_dhaka" : "outside_dhaka",
    });
  }, [selectedDivision, selectedDistrict, selectedUpazila]);

  const handleDivisionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDiv = e.target.value;
    setSelectedDivision(newDiv);
    const newDistricts = getDistrictsByDivision(newDiv);
    const firstDist = newDistricts[0]?.id || "";
    setSelectedDistrict(firstDist);
    const newUpazilas = getUpazilasByDistrict(firstDist);
    setSelectedUpazila(newUpazilas[0]?.id || "");
  };

  const handleDistrictChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDist = e.target.value;
    setSelectedDistrict(newDist);
    const newUpazilas = getUpazilasByDistrict(newDist);
    setSelectedUpazila(newUpazilas[0]?.id || "");
  };

  const handleUpazilaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedUpazila(e.target.value);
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
            value={selectedDivision}
            onChange={handleDivisionChange}
            className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-medium cursor-pointer text-slate-900 dark:text-white"
          >
            {BANGLADESH_DIVISIONS.map((div) => (
              <option key={div.id} value={div.id} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                {language === "bn" ? div.nameBn : div.nameEn}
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
            value={selectedDistrict}
            onChange={handleDistrictChange}
            className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-medium cursor-pointer text-slate-900 dark:text-white"
          >
            {districts.map((dist) => (
              <option key={dist.id} value={dist.id} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                {language === "bn" ? dist.nameBn : dist.nameEn}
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
            value={selectedUpazila}
            onChange={handleUpazilaChange}
            className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-medium cursor-pointer text-slate-900 dark:text-white"
          >
            {upazilas.map((up) => (
              <option key={up.id} value={up.id} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                {language === "bn" ? up.nameBn : up.nameEn}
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

      {/* Zone Status Notice */}
      <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 p-2.5 rounded-xl text-xs flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            {selectedDistrict === "dhaka-city"
              ? language === "bn"
                ? "ঢাকার ভেতরের ডেলিভারি জোন (২৪-৪৮ ঘণ্টায় ডেলিভারি)"
                : "Inside Dhaka Delivery Zone (Estimated 24h delivery)"
              : language === "bn"
              ? "ঢাকার বাইরের ডেলিভারি জোন (৪৮-৭২ ঘণ্টায় ডেলিভারি)"
              : "Outside Dhaka Nationwide Zone (Estimated 48-72h delivery)"}
          </span>
        </div>
        <span className="font-bold font-mono">
          {selectedDistrict === "dhaka-city" ? "৳ 60.00" : "৳ 120.00"}
        </span>
      </div>
    </div>
  );
}
