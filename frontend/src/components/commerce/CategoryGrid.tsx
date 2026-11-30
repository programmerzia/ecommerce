"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { localized, type ApiCategoryNode } from "@/lib/api/catalog";

/** Tile photos used when a category has no image of its own (the API's `image_url` is null until one is uploaded). */
const FALLBACK_TILE_IMAGES = [
  "https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=500&q=80",
];

const TILE_COUNT = 6;

export function CategoryGrid({
  categories,
  counts,
  title,
  subtitle,
  limit = TILE_COUNT,
}: {
  categories: Pick<ApiCategoryNode, "id" | "slug" | "name_en" | "name_bn" | "image_url">[];
  counts: Record<string, number>;
  /** A home section's own heading (English, Bangla); the default is the "popular categories" copy. */
  title?: { en: string; bn: string };
  subtitle?: boolean;
  /** Tiles shown; the popular-categories block shows 6, a staff-made grid up to 12. */
  limit?: number;
}) {
  const { language } = useLocale();
  if (categories.length === 0) return null;

  return (
    <section className="my-10">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {title ? (language === "bn" ? title.bn || title.en : title.en) : language === "bn" ? "জনপ্রিয় ক্যাটাগরি ব্রাউজ করুন" : "Browse Popular Categories"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {language === "bn" ? "আপনার পছন্দের ক্যাটাগরি নির্বাচন করুন" : "Carefully selected premium categories for nationwide shoppers"}
          </p>
        </div>
        <Link
          href="/products"
          className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition"
        >
          <span>{language === "bn" ? "সবগুলো দেখুন" : "View All"}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {categories.slice(0, limit).map((cat, index) => (
          <Link
            key={cat.id}
            href={`/products?category=${cat.slug}`}
            className="group relative rounded-xl overflow-hidden aspect-[4/5] bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-subtle hover:shadow-card transition-all duration-300 flex flex-col justify-end p-3.5"
          >
            <Image
              src={cat.image_url ?? FALLBACK_TILE_IMAGES[index % FALLBACK_TILE_IMAGES.length]}
              alt={cat.name_en}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 16vw"
              className="object-cover group-hover:scale-110 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/10 to-transparent" />
            
            <div className="relative z-10 text-white">
              <h3 className="text-xs sm:text-sm font-bold leading-tight group-hover:text-emerald-300 transition">
                {localized(cat, language)}
              </h3>
              {counts[cat.slug] !== undefined && (
                <p className="text-[10px] text-slate-300 mt-0.5">{language === "bn" ? `${counts[cat.slug]}টি পণ্য` : `${counts[cat.slug]} items`}</p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
