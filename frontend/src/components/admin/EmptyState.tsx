"use client";

/** EmptyState: icon, title, optional body and action. Used by DataTable and any list with nothing to show. `title` / `body` are bilingual labels. */

import React from "react";
import { Inbox } from "lucide-react";
import { tr, useAdminLanguage, type Bi } from "./i18n";

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: Bi; body?: Bi; action?: React.ReactNode }) {
  const language = useAdminLanguage();
  return (
    <div className="px-6 py-12 text-center space-y-2" role="status">
      <div className="mx-auto w-fit text-slate-300 dark:text-slate-600">{icon ?? <Inbox className="w-10 h-10" aria-hidden="true" />}</div>
      <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{tr(title, language)}</p>
      {body && <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{tr(body, language)}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
