"use client";

import React, { createContext, useContext, useMemo } from "react";
import { FALLBACK_SETTINGS, storeInfoFrom, type PublicSettings, type StoreInfo } from "@/lib/api/settings";
import { useLocale } from "@/context/LocaleContext";

/**
 * The public store settings, fetched once on the server by the root layout and provided to every client component.
 * Outside a provider (tests, isolated renders) the fallback is used, so a component never has to handle "no settings".
 */
const StoreSettingsContext = createContext<PublicSettings>(FALLBACK_SETTINGS);

export function StoreSettingsProvider({ settings, children }: { settings: PublicSettings; children: React.ReactNode }) {
  return <StoreSettingsContext.Provider value={settings}>{children}</StoreSettingsContext.Provider>;
}

export const useStoreSettings = (): PublicSettings => useContext(StoreSettingsContext);

/** Name, address, phone, email and VAT BIN in the current language, for the invoice and packing slip. */
export function useStoreInfo(): StoreInfo {
  const settings = useStoreSettings();
  const { language } = useLocale();
  return useMemo(() => storeInfoFrom(settings, language), [settings, language]);
}
