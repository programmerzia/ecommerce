/**
 * How VAT is shown next to a total (RET-01 / PAY-08). The order (or quote) carries `tax_inclusive`, `vat_rate_bp` and
 * `tax_total`; the screens print one line from them and never add or subtract prices.
 *
 * - `tax_inclusive` true: prices already contain the VAT, so the line is a note ("VAT included (7.5%)"), not an addition.
 * - `tax_inclusive` false: the VAT was added on top ("VAT (7.5%)").
 * - A zero VAT amount hides the line.
 */

import type { Language } from "@/types";
import { toBengaliNumber } from "@/lib/formatters";
import type { Money } from "./money";

/** 750 -> "7.5", 1500 -> "15", 5 -> "0.05". Whole-number string maths, no float rounding. */
export function vatPercentText(rateBp: number): string {
  const bp = Math.max(0, Math.round(Number.isFinite(rateBp) ? rateBp : 0));
  const whole = Math.trunc(bp / 100);
  const frac = String(bp % 100).padStart(2, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : String(whole);
}

export interface VatLine {
  label: string;
  amount: Money;
  /** True when the VAT was added to the prices; false when it is already inside them. */
  added: boolean;
}

/** The VAT line for a total, or null when there is nothing to show (zero VAT). */
export function vatLine(input: { tax_total: Money; tax_inclusive?: boolean; vat_rate_bp?: number }, language: Language): VatLine | null {
  if (!input.tax_total || input.tax_total.amount <= 0) return null;
  const inclusive = input.tax_inclusive !== false;
  const rate = input.vat_rate_bp && input.vat_rate_bp > 0 ? vatPercentText(input.vat_rate_bp) : null;
  const shown = rate ? ` (${language === "bn" ? toBengaliNumber(rate) : rate}%)` : "";
  const base = language === "bn" ? (inclusive ? "ভ্যাট অন্তর্ভুক্ত" : "ভ্যাট") : inclusive ? "VAT included" : "VAT";
  return { label: `${base}${shown}`, amount: input.tax_total, added: !inclusive };
}
