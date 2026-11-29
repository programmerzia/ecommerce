"use client";

/**
 * ExportButton: downloads a CSV (or any file) from an API path with the staff session.
 *   <ExportButton path="/admin/orders/export" query={{ status: "confirmed" }} filename="orders.csv" />
 * It goes through `download()` in lib/api/client.ts (same-origin proxy, Bearer from the httpOnly cookie), so a failure is an ApiError
 * shown as a toast. Pass the list's current filters in `query` so the export matches the screen. Hide it with `visible={false}` when the
 * staff member lacks the permission or the endpoint does not exist yet.
 */

import React, { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { download, saveBlob } from "@/lib/api/client";
import { useToast } from "@/components/common/ToastProvider";
import { smallButton } from "./ui";
import { tr, useAdminLanguage, type Bi } from "./i18n";

export function ExportButton({
  path,
  query,
  filename = "export.csv",
  label = { en: "Export CSV", bn: "সিএসভি এক্সপোর্ট" },
  visible = true,
}: {
  path: string;
  query?: Record<string, string | number | boolean | null | undefined>;
  filename?: string;
  label?: Bi;
  visible?: boolean;
}) {
  const language = useAdminLanguage();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!visible) return null;

  const run = async () => {
    setBusy(true);
    try {
      const file = await download(path, { query, auth: "staff", fallbackName: filename });
      saveBlob(file.blob, file.filename);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={run} disabled={busy} className={`${smallButton} inline-flex items-center gap-1.5 py-2`}>
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
      {tr(label, language)}
    </button>
  );
}
