"use client";

import React from "react";
import { useLocale } from "@/context/LocaleContext";
import type { StaticPage } from "@/lib/api/cms";
import { pickLanguage } from "@/lib/api/cms";

/**
 * A static page in the shopper's language. The HTML was sanitised by the API when staff saved it
 * (symfony/html-sanitizer: no scripts, event handlers, iframes or javascript: URLs), so it is rendered as is.
 */
export function PageBody({ page }: { page: Pick<StaticPage, "title_en" | "title_bn" | "body_en" | "body_bn"> }) {
  const { language } = useLocale();
  return (
    <article className="max-w-3xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 shadow-subtle" data-testid="static-page">
      <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mb-6">{pickLanguage(page.title_en, page.title_bn, language)}</h1>
      <div className="cms-content" dangerouslySetInnerHTML={{ __html: pickLanguage(page.body_en, page.body_bn, language) }} />
    </article>
  );
}
