"use client";

import React, { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

/** Full-size image viewer: arrows or the left/right keys move, Escape or a click on the backdrop closes. */
export function Lightbox({ images, index, onIndex, onClose }: { images: { url: string }[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onIndex((index + 1) % images.length);
      else if (e.key === "ArrowLeft") onIndex((index - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, images.length, onIndex, onClose]);

  const current = images[index];
  if (!current) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={onClose} data-testid="lightbox">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 text-white/80 hover:text-white p-2">
        <X className="w-6 h-6" />
      </button>
      {images.length > 1 && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + images.length) % images.length); }} aria-label="Previous" className="absolute left-3 text-white/80 hover:text-white p-2">
          <ChevronLeft className="w-8 h-8" />
        </button>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={current.url} alt="" className="max-h-[85vh] max-w-full rounded-xl object-contain" onClick={(e) => e.stopPropagation()} />
      {images.length > 1 && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % images.length); }} aria-label="Next" className="absolute right-3 text-white/80 hover:text-white p-2">
          <ChevronRight className="w-8 h-8" />
        </button>
      )}
    </div>
  );
}
