/**
 * Admin toolkit: bilingual labels.
 *
 * A label is either a plain string (shown as is) or `{ en, bn }`. `tr(label, language)` picks one.
 * `useAdminLanguage()` reads the locale from the LocaleProvider but falls back to English when there is none, so
 * toolkit components also render in tests and in isolation.
 */

import { useLocale } from "@/context/LocaleContext";
import type { Language } from "@/types";

export type Bi = string | { en: string; bn: string };

export const tr = (label: Bi, language: Language): string => (typeof label === "string" ? label : language === "bn" ? label.bn || label.en : label.en);

export function useAdminLanguage(): Language {
  try {
    return useLocale().language;
  } catch {
    return "en";
  }
}
