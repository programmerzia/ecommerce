/**
 * Money on the wire is always { amount: <integer poisha>, currency: "BDT" }.
 * 1 taka = 100 poisha. Keep amounts as integers and do arithmetic on
 * `amount`; convert to taka only at the moment of display.
 */

import type { Language } from "@/types";
import { formatPrice } from "@/lib/formatters";

export interface Money {
  amount: number;
  currency: "BDT";
}

export const money = (amountInPoisha: number): Money => ({ amount: Math.round(amountInPoisha), currency: "BDT" });

/** For admin forms that hold a taka number (prefer `parseTakaToPoisha` for text typed by a person). */
export const takaToPoisha = (taka: number): number => Math.round(taka * 100);

export const poishaToTaka = (poisha: number): number => poisha / 100;

/** ৳ 1,450 / ৳ ১,৪৫০ using the storefront's existing formatter. */
export function formatMoney(value: Money, language: Language = "en"): string {
  return formatPrice(poishaToTaka(value.amount), language);
}
