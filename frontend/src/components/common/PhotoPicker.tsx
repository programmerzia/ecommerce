"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { customerUploads, uploadProblem, type CustomerUploadPurpose } from "@/lib/api";
import { useToast } from "@/components/common/ToastProvider";
import { useLocale } from "@/context/LocaleContext";

export interface PickedPhoto {
  id: string;
  url: string;
}

/** Up to `max` photos uploaded through the customer upload API; hands back `{ id, url }` for each (the id goes to the owning request). */
export function PhotoPicker({
  purpose,
  value,
  onChange,
  max,
  label,
  disabled = false,
}: {
  purpose: CustomerUploadPurpose;
  value: PickedPhoto[];
  onChange: (next: PickedPhoto[]) => void;
  max: number;
  label: string;
  disabled?: boolean;
}) {
  const { language } = useLocale();
  const bn = language === "bn";
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setProblem(null);
    let current = value;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        if (current.length >= max) break;
        const bad = uploadProblem(file);
        if (bad === "type") {
          setProblem(bn ? "শুধু JPEG, PNG বা WebP ছবি দিন।" : "Use a JPEG, PNG or WebP image.");
          continue;
        }
        if (bad === "size") {
          setProblem(bn ? "ছবির আকার ৫ এমবির বেশি।" : "The image is larger than 5 MB.");
          continue;
        }
        try {
          const up = await customerUploads.upload(file, purpose);
          current = [...current, { id: up.id, url: up.url }];
          onChange(current);
        } catch (e) {
          toast.error(e);
          break;
        }
      }
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
        {label} <span className="font-normal text-slate-400">({value.length}/{max})</span>
      </span>
      <div className="flex flex-wrap gap-2">
        {value.map((photo) => (
          <div key={photo.id} className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(value.filter((p) => p.id !== photo.id))}
              aria-label={bn ? "ছবি সরান" : "Remove photo"}
              disabled={disabled}
              className="absolute top-0.5 right-0.5 bg-black/60 hover:bg-black/80 text-white rounded-full p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        {value.length < max && (
          <>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" aria-label={label} data-testid={`photo-input-${purpose}`} onChange={(e) => void pick(e.target.files)} />
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={busy || disabled}
              className="w-16 h-16 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 text-slate-400 hover:text-emerald-600 hover:border-emerald-500 flex items-center justify-center disabled:opacity-50"
              aria-label={bn ? "ছবি যোগ করুন" : "Add photo"}
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
            </button>
          </>
        )}
      </div>
      {problem && (
        <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
