"use client";

import React, { useState } from "react";

interface ProductGalleryProps {
  images: string[];
  productName: string;
}

export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // A different image set (another variant was picked) starts from its first photo
  const [lastImages, setLastImages] = useState(images);
  if (lastImages.join("|") !== images.join("|")) {
    setLastImages(images);
    setActiveImageIndex(0);
  }

  const activeImage = images[activeImageIndex] || images[0] || "";

  return (
    <div className="space-y-4">
      {/* Main Image Display */}
      <div className="relative aspect-square w-full rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-subtle group">
        <img
          src={activeImage}
          alt={productName}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
        />
      </div>

      {/* Thumbnails Strip */}
      {images.length > 1 && (
        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={idx}
              onClick={() => setActiveImageIndex(idx)}
              className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition shrink-0 bg-white ${
                idx === activeImageIndex
                  ? "border-emerald-600 ring-2 ring-emerald-500/20"
                  : "border-slate-200 hover:border-slate-300 opacity-70 hover:opacity-100"
              }`}
            >
              <img src={img} alt={`${productName} thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
