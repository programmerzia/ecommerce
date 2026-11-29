"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { adminCatalog } from "@/lib/api";
import { useToast } from "@/components/common/ToastProvider";
import { FieldError, labelClass } from "@/components/admin/ui";

const MAX_MB = 5;

/** One image for a banner: uploads through the shared admin upload helper (`purpose=banner`) and hands back the stored `path`. */
export function ImageUploadField({
  label,
  url,
  required = false,
  error,
  onChange,
  testId,
  purpose = "banner",
}: {
  label: string;
  url: string;
  required?: boolean;
  error?: string;
  /** `path` is "" when the image is removed. */
  onChange: (path: string, url: string) => void;
  testId?: string;
  /** Which upload folder the API files it under. */
  purpose?: "product" | "brand" | "category" | "banner";
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string>();

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setLocalError(undefined);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setLocalError("Use a JPEG, PNG or WebP image.");
    if (file.size > MAX_MB * 1024 * 1024) return setLocalError(`The image is larger than ${MAX_MB} MB.`);
    setBusy(true);
    try {
      const uploaded = await adminCatalog.upload(file, purpose);
      onChange(uploaded.path, uploaded.url);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <span className={labelClass}>
        {label}
        {required && " *"}
      </span>
      <div className="flex items-center gap-3">
        <div className="w-28 h-16 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden flex items-center justify-center text-slate-400 shrink-0">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="w-full h-full object-cover" />
          ) : (
            <ImagePlus className="w-5 h-5" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" data-testid={testId} aria-label={label} onChange={(e) => void pick(e.target.files?.[0])} />
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
            {url ? "Replace" : "Upload"}
          </button>
          {url && !required && (
            <button type="button" onClick={() => onChange("", "")} className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold text-slate-500 hover:text-red-600">
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          )}
        </div>
      </div>
      <FieldError message={localError ?? error} />
    </div>
  );
}
