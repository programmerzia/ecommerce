import type { ApiLocation, DeliveryQuote } from "@/lib/api";
import type { Language } from "@/types";
import { toBengaliNumber } from "@/lib/formatters";

/** The id to preselect: the first location whose English name matches `preferredName`, else the first in the list. */
export function pickDefaultId(list: ApiLocation[], preferredName?: string): number | null {
  if (list.length === 0) return null;
  const preferred = preferredName ? list.find((l) => l.name_en === preferredName) : undefined;
  return (preferred ?? list[0]).id;
}

export const locationName = (item: ApiLocation, language: Language): string => (language === "bn" ? item.name_bn : item.name_en);

/** "Estimated 1-2 days delivery" from the quote's ETA. Display only. */
export function etaLabel(eta: DeliveryQuote["eta_days"], language: Language): string {
  const range = eta.min === eta.max ? `${eta.min}` : `${eta.min}-${eta.max}`;
  if (language === "bn") return `আনুমানিক ${toBengaliNumber(range)} দিনে ডেলিভারি`;
  return `Estimated ${range} ${eta.max === 1 ? "day" : "days"} delivery`;
}
