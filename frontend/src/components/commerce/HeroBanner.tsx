"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Sparkles, Shield, ArrowRight, CreditCard, Zap, Truck } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { isExternalLink, pickLanguage, safeBannerLink, type HomeBanner } from "@/lib/api/cms";

const GRADIENTS = ["from-slate-950 via-slate-900 to-emerald-950", "from-slate-950 via-slate-900 to-indigo-950", "from-slate-950 via-slate-900 to-teal-950"];

/** One hero slide, whether it came from a banner or from the built-in fallback. */
interface Slide {
  id: number;
  tagEn: string;
  tagBn: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  ctaEn: string;
  ctaBn: string;
  link: string;
  image: string | null;
  imageMobile: string | null;
}

/** Shown when staff have no live hero banner: neutral store copy only, no offers or prices that could be wrong. */
const FALLBACK_SLIDES: Slide[] = [
  {
    id: 0,
    tagEn: "WELCOME",
    tagBn: "স্বাগতম",
    titleEn: "Genuine Products, Delivered Across Bangladesh",
    titleBn: "সারা বাংলাদেশে খাঁটি পণ্য, দ্রুত ডেলিভারি",
    descEn: "Shop phones, fashion, electronics and more. Pay by bKash, Nagad, card or cash on delivery.",
    descBn: "ফোন, ফ্যাশন, ইলেকট্রনিক্স ও আরও অনেক কিছু। বিকাশ, নগদ, কার্ড বা ক্যাশ অন ডেলিভারিতে পেমেন্ট করুন।",
    ctaEn: "Browse Catalog",
    ctaBn: "পণ্য ব্রাউজ করুন",
    link: "/products",
    image: null,
    imageMobile: null,
  },
];

const toSlide = (b: HomeBanner): Slide => ({
  id: b.id,
  tagEn: "",
  tagBn: "",
  titleEn: b.title_en,
  titleBn: b.title_bn,
  descEn: b.subtitle_en ?? "",
  descBn: b.subtitle_bn ?? b.subtitle_en ?? "",
  ctaEn: b.cta_label_en ?? "",
  ctaBn: b.cta_label_bn ?? b.cta_label_en ?? "",
  link: safeBannerLink(b.link_url),
  image: b.image_desktop_url,
  imageMobile: b.image_mobile_url,
});

const FALLBACK_PROMOS = [
  { id: -1, link: "/offers", titleEn: "Coupons & Offers", titleBn: "কুপন ও অফার", textEn: "Collect a code and apply it at checkout.", textBn: "কোড সংগ্রহ করুন, চেকআউটে ব্যবহার করুন।", ctaEn: "See offers", ctaBn: "অফার দেখুন" },
  { id: -2, link: "/track-order", titleEn: "Track Your Parcel", titleBn: "পার্সেল ট্র্যাক করুন", textEn: "Enter your order number and phone to see where it is.", textBn: "অর্ডার নম্বর ও ফোন নম্বর দিয়ে দেখুন পার্সেল কোথায়।", ctaEn: "Track order", ctaBn: "অর্ডার ট্র্যাক" },
];

const FALLBACK_STRIP = [
  { id: -1, link: "/products", titleEn: "Cash on Delivery", titleBn: "ক্যাশ অন ডেলিভারি", textEn: "Pay when it arrives", textBn: "পণ্য হাতে পেয়ে পেমেন্ট" },
  { id: -2, link: "/products", titleEn: "Genuine Products", titleBn: "১০০% আসল পণ্য", textEn: "Sourced from trusted suppliers", textBn: "বিশ্বস্ত সরবরাহকারী থেকে" },
  { id: -3, link: "/offers", titleEn: "Coupons & Offers", titleBn: "কুপন ও অফার", textEn: "Save on your next order", textBn: "পরের অর্ডারে সাশ্রয়" },
  { id: -4, link: "/track-order", titleEn: "Live Parcel Tracking", titleBn: "লাইভ অর্ডার ট্র্যাকিং", textEn: "Know where your order is", textBn: "জানুন অর্ডার কোথায়" },
];

const STRIP_STYLES = [
  { icon: Zap, box: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400", hover: "hover:border-emerald-300 dark:hover:border-emerald-700" },
  { icon: CreditCard, box: "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400", hover: "hover:border-blue-300 dark:hover:border-blue-700" },
  { icon: Shield, box: "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400", hover: "hover:border-amber-300 dark:hover:border-amber-700" },
  { icon: Truck, box: "bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400", hover: "hover:border-teal-300 dark:hover:border-teal-700" },
];

const PROMO_STYLES = [
  { card: "bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-900 dark:to-slate-950 border-slate-800", text: "text-slate-300", cta: "text-emerald-400", hover: "group-hover:text-emerald-400" },
  { card: "bg-gradient-to-br from-emerald-600 to-teal-700 dark:from-emerald-800 dark:to-teal-900 border-emerald-500/40", text: "text-emerald-50/90", cta: "text-white", hover: "" },
];

/** A link that opens in the same tab for site paths and in a new one for other sites. */
function BannerLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return isExternalLink(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export interface HeroBannerProps {
  hero: HomeBanner[];
  promo: HomeBanner[];
  strip: HomeBanner[];
}

export function HeroBanner({ hero, promo, strip }: HeroBannerProps) {
  const { language } = useLocale();
  const [currentSlide, setCurrentSlide] = useState(0);
  const SLIDES: Slide[] = hero.length > 0 ? hero.map(toSlide) : FALLBACK_SLIDES;

  useEffect(() => {
    if (hero.length < 2) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % hero.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [hero.length]);

  const slide = SLIDES[currentSlide % SLIDES.length];
  const gradient = GRADIENTS[currentSlide % GRADIENTS.length];
  const slideTag = language === "bn" ? slide.tagBn : slide.tagEn;
  const slideDesc = language === "bn" ? slide.descBn : slide.descEn;
  const slideCta = language === "bn" ? slide.ctaBn : slide.ctaEn;

  const promoCards = promo.slice(0, 2);
  const stripTiles = strip.slice(0, 4);

  return (
    <section className="my-4 sm:my-6 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 8-col Main Hero Carousel */}
        <div className="lg:col-span-8 relative overflow-hidden rounded-3xl bg-slate-950 text-white shadow-card border border-slate-800/80 flex items-center" data-testid="hero-banner">
          <div className={`absolute inset-0 bg-gradient-to-r ${gradient} opacity-95 transition-all duration-700`} />

          <div className="relative w-full px-6 py-10 sm:px-10 sm:py-12">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Text Content */}
              <div className={`${slide.image ? "md:col-span-7" : "md:col-span-12"} space-y-3.5 sm:space-y-4`}>
                {slideTag && (
                  <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{slideTag}</span>
                  </div>
                )}

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white leading-tight tracking-tight">
                  {language === "bn" ? slide.titleBn : slide.titleEn}
                </h1>

                {slideDesc && <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-lg">{slideDesc}</p>}

                {slideCta && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <BannerLink
                      href={slide.link}
                      className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-5 py-2.5 rounded-full text-xs sm:text-sm transition shadow-md hover:shadow-emerald-500/20 active:scale-95"
                    >
                      <span>{slideCta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </BannerLink>
                  </div>
                )}
              </div>

              {/* Hero Image Showcase */}
              {slide.image && (
                <div className="md:col-span-5 relative flex justify-center">
                  <div className="relative w-full max-w-[360px] aspect-[4/3] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-slate-900">
                    <Image
                      src={slide.image}
                      alt={slide.titleEn}
                      fill
                      priority
                      className={`object-cover transition-opacity duration-500 ${slide.imageMobile ? "hidden md:block" : ""}`}
                      sizes="(max-width: 768px) 100vw, 300px"
                    />
                    {slide.imageMobile && (
                      <Image src={slide.imageMobile} alt={slide.titleEn} fill priority className="object-cover md:hidden" sizes="100vw" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {SLIDES.length > 1 && (
            <>
              {/* Slide Navigation Arrows */}
              <button
                onClick={() => setCurrentSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white backdrop-blur-md border border-white/10 flex items-center justify-center transition active:scale-90"
                aria-label="Previous slide"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => setCurrentSlide((prev) => (prev + 1) % SLIDES.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white backdrop-blur-md border border-white/10 flex items-center justify-center transition active:scale-90"
                aria-label="Next slide"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Slide Dots Indicator */}
              <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center space-x-1.5">
                {SLIDES.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentSlide(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${idx === currentSlide ? "w-6 bg-emerald-400" : "w-1.5 bg-white/40"}`}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right 4-col Stacked Side Promo Cards */}
        <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4" data-testid="promo-banners">
          {promoCards.length > 0
            ? promoCards.map((b, i) => {
                const style = PROMO_STYLES[i % PROMO_STYLES.length];
                const sub = pickLanguage(b.subtitle_en, b.subtitle_bn, language);
                const cta = pickLanguage(b.cta_label_en, b.cta_label_bn, language);
                return (
                  <BannerLink key={b.id} href={safeBannerLink(b.link_url)} className={`group relative overflow-hidden rounded-2xl border p-5 flex flex-col justify-between shadow-subtle hover:shadow-card transition text-white min-h-[140px] ${style.card}`}>
                    <Image src={b.image_desktop_url} alt="" fill sizes="(max-width: 1024px) 100vw, 400px" className="object-cover opacity-70 group-hover:opacity-80 transition" />
                    <div className="relative space-y-1.5">
                      <h3 className={`text-base font-extrabold text-white transition ${style.hover}`}>{pickLanguage(b.title_en, b.title_bn, language)}</h3>
                      {sub && <p className={`text-xs leading-relaxed ${style.text}`}>{sub}</p>}
                    </div>
                    {cta && (
                      <div className={`relative mt-3 flex items-center gap-1 text-xs font-bold group-hover:translate-x-1 transition-transform ${style.cta}`}>
                        <span>{cta}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </BannerLink>
                );
              })
            : FALLBACK_PROMOS.map((p, i) => {
                const style = PROMO_STYLES[i % PROMO_STYLES.length];
                return (
                  <Link key={p.id} href={p.link} className={`group relative overflow-hidden rounded-2xl border p-5 flex flex-col justify-between shadow-subtle hover:shadow-card transition text-white ${style.card}`}>
                    <div className="space-y-1.5">
                      <h3 className={`text-base font-extrabold text-white transition ${style.hover}`}>{language === "bn" ? p.titleBn : p.titleEn}</h3>
                      <p className={`text-xs leading-relaxed ${style.text}`}>{language === "bn" ? p.textBn : p.textEn}</p>
                    </div>
                    <div className={`mt-3 flex items-center gap-1 text-xs font-bold group-hover:translate-x-1 transition-transform ${style.cta}`}>
                      <span>{language === "bn" ? p.ctaBn : p.ctaEn}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </Link>
                );
              })}
        </div>
      </div>

      {/* Quick Service Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="strip-banners">
        {(stripTiles.length > 0
          ? stripTiles.map((b) => ({ id: b.id, link: safeBannerLink(b.link_url), title: pickLanguage(b.title_en, b.title_bn, language), text: pickLanguage(b.subtitle_en, b.subtitle_bn, language) }))
          : FALLBACK_STRIP.map((t) => ({ id: t.id, link: t.link, title: language === "bn" ? t.titleBn : t.titleEn, text: language === "bn" ? t.textBn : t.textEn }))
        ).map((tile, i) => {
          const style = STRIP_STYLES[i % STRIP_STYLES.length];
          const Icon = style.icon;
          return (
            <BannerLink
              key={tile.id}
              href={tile.link}
              className={`flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-subtle transition ${style.hover}`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${style.box}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{tile.title}</p>
                {tile.text && <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{tile.text}</p>}
              </div>
            </BannerLink>
          );
        })}
      </div>
    </section>
  );
}
