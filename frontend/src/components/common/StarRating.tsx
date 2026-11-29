"use client";

import React from "react";
import { Star } from "lucide-react";

/** Read-only stars (whole numbers fill; `size` is a Tailwind size class). */
export function Stars({ value, size = "w-3.5 h-3.5" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex items-center text-amber-500" role="img" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${size} ${i <= Math.round(value) ? "fill-current" : "text-slate-200 dark:text-slate-700"}`} />
      ))}
    </span>
  );
}

/** Pick 1 to 5 stars. Keyboard: tab to a star, Enter or Space picks it. */
export function StarInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex items-center gap-0.5 text-amber-500">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i}`} onClick={() => onChange(i)} className="p-0.5 rounded hover:scale-110 transition" data-testid={`star-${i}`}>
          <Star className={`w-7 h-7 ${i <= value ? "fill-current" : "text-slate-300 dark:text-slate-600"}`} />
        </button>
      ))}
    </div>
  );
}
