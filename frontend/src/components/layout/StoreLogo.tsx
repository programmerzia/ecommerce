"use client";

import React from "react";
import { useStoreSettings } from "@/context/StoreSettingsContext";

/** The store's logo image when `store_logo_url` is set, else a tile with the first letter of the store name. */
export function StoreLogo({ size = "md" }: { size?: "sm" | "md" }) {
  const { store_name, store_logo_url } = useStoreSettings();
  const box = size === "sm" ? "w-8 h-8 rounded-lg text-lg" : "w-9 h-9 rounded-xl text-xl";
  if (store_logo_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={store_logo_url} alt={store_name} className={`${box} object-contain bg-white`} />;
  }
  return (
    <div className={`${box} bg-gradient-to-tr from-slate-900 via-slate-800 to-emerald-600 dark:from-emerald-500 dark:to-teal-600 flex items-center justify-center text-white font-black shadow-sm`} aria-hidden="true">
      {store_name.charAt(0).toUpperCase()}
    </div>
  );
}
