"use client";

import React, { useState } from "react";
import { Package } from "lucide-react";

/** A product photo from the API, or a neutral box when the item has none. */
export function OrderThumb({ url, alt, size = "w-10 h-10" }: { url: string | null; alt: string; size?: string }) {
  // A photo that fails to load (moved media host, deleted file) falls back to the neutral box.
  const [failed, setFailed] = useState(false);
  return (
    <div className={`${size} rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center`}>
      {url && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt} className="w-full h-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <Package className="w-4 h-4 text-slate-400 dark:text-slate-500" />
      )}
    </div>
  );
}
