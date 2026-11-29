"use client";

import { copyText } from "@/lib/clipboard";
import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Star,
  ShoppingCart,
  Zap,
  Truck,
  RotateCcw,
  ShieldCheck,
  Check,
  Minus,
  Plus,
  ChevronRight,
  Share2,
  Clock,
  Eye,
  CheckCircle2
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductGallery } from "@/components/commerce/ProductGallery";
import { VariantPicker } from "@/components/commerce/VariantPicker";
import { ProductReviews } from "@/components/commerce/ProductReviews";
import { ProductCard } from "@/components/commerce/ProductCard";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/components/common/ToastProvider";
import {
  catalog,
  defaultVariant,
  galleryImages,
  liveVariants,
  localized,
  selectOption,
  selectionOf,
  variantLabel,
  type ApiProductCard,
  type ApiProductDetail,
} from "@/lib/api/catalog";
import { formatMoney } from "@/lib/api/money";
import { returnWindowText } from "@/lib/api/settings";
import { vatPercentText } from "@/lib/api/vat";
import { useStoreSettings } from "@/context/StoreSettingsContext";

/** Quantity cap while the API reports no stock figure (INV-01 not built): same as the cart's. */
const UNKNOWN_STOCK_QTY_CAP = 10;

export function ProductView({ detail: initialDetail, related }: { detail: ApiProductDetail; related: ApiProductCard[] }) {
  const { language, t } = useLocale();
  const storeSettings = useStoreSettings();
  const returnDays = returnWindowText(storeSettings, language);
  // The setting decides the wording: nothing is claimed when there is no VAT.
  const vatPct = storeSettings.vat_rate_bp > 0 ? vatPercentText(storeSettings.vat_rate_bp) : null;
  const vatNote = vatPct
    ? storeSettings.vat_inclusive
      ? language === "bn" ? `ভ্যাট (${vatPct}%) অন্তর্ভুক্ত` : `Inclusive of ${vatPct}% VAT`
      : language === "bn" ? `ভ্যাট (${vatPct}%) চেকআউটে যোগ হবে` : `${vatPct}% VAT is added at checkout`
    : null;
  const { addItem, openDrawer, isBusy } = useCart();
  const router = useRouter();

  const toast = useToast();

  // The cached server copy is shown at once; on mount we refetch so price and availability are current
  // at the moment of purchase (docs/FRONTEND_INTEGRATION.md §4).
  const [detail, setDetail] = useState(initialDetail);
  useEffect(() => {
    setDetail(initialDetail);
    const controller = new AbortController();
    catalog
      .product(initialDetail.slug, { fresh: true, signal: controller.signal })
      .then(setDetail)
      .catch((e) => {
        if (controller.signal.aborted) return;
        // The page is still usable from the cached copy; only say so when it is a real fault
        if (e?.code === "NOT_FOUND") toast.error(e);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDetail]);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const live = liveVariants(detail);
  const selectedVariant = live.find((v) => v.id === selectedId) ?? defaultVariant(detail) ?? detail.variants[0];
  const selection = useMemo(() => selectionOf(detail, selectedVariant), [detail, selectedVariant]);
  const handleSelectOption = (attributeId: number, valueId: number) => {
    const next = selectOption(detail, selection, attributeId, valueId);
    if (next) {
      setSelectedId(next.id);
      setQuantity(1);
    }
  };

  const images = galleryImages(detail, selectedVariant.id);
  const name = localized(detail, language);
  const inStock = selectedVariant.is_active && selectedVariant.availability.in_stock;
  const maxQuantity = selectedVariant.availability.quantity ?? UNKNOWN_STOCK_QTY_CAP;
  const description = (language === "bn" ? detail.description_bn : detail.description_en) ?? detail.description_en ?? detail.short_description_en ?? "";
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<"desc" | "reviews">("desc");
  const [copied, setCopied] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [addedToast, setAddedToast] = useState(false);

  // Monitor scroll position to reveal sticky buy bar
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 450) {
        setShowStickyBar(true);
      } else {
        setShowStickyBar(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleAddToCart = async () => {
    if (!(await addItem(selectedVariant.id, quantity))) return;
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2000);
  };

  const handleBuyNow = async () => {
    if (await addItem(selectedVariant.id, quantity)) router.push("/checkout");
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      void copyText(window.location.href).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const relatedProducts = related.filter((p) => p.id !== detail.id).slice(0, 4);

  return (
    <StoreShell>
      <>
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 mb-6 overflow-x-auto whitespace-nowrap">
          <Link href="/" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/products" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
            Products
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          {detail.breadcrumb.map((crumb) => (
            <React.Fragment key={crumb.id}>
              <Link href={`/products?category=${crumb.slug}`} className="text-slate-400 dark:text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                {localized(crumb, language)}
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
            </React.Fragment>
          ))}
          <span className="text-slate-900 dark:text-white font-bold truncate max-w-xs">{name}</span>
        </nav>

        {/* Product Hero Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-subtle mb-10 transition-colors">
          {/* Gallery Column */}
          <div className="lg:col-span-5">
            <ProductGallery images={images} productName={detail.name_en} />
          </div>

          {/* Details & Actions Column */}
          <div className="lg:col-span-7 space-y-5">
            {/* Brand, Share & Title */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                  {detail.brand ? localized(detail.brand, language) : "Official"} {detail.brand ? "Official" : "Store"}
                </span>
                <button
                  onClick={handleShare}
                  className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white p-1 rounded transition"
                  title="Share product"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{copied ? "Copied!" : "Share"}</span>
                </button>
              </div>

              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-snug">
                {name}
              </h1>

              {/* Rating & Social Proof Live Badge */}
              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
                <div className="flex items-center text-amber-500">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.floor(detail.rating.average) ? "fill-current" : "text-slate-200 dark:text-slate-700"
                      }`}
                    />
                  ))}
                </div>
                <span className="font-bold text-slate-900 dark:text-white font-mono">{detail.rating.average}</span>
                <span className="text-slate-400 dark:text-slate-600">·</span>
                <button
                  onClick={() => setActiveTab("reviews")}
                  className="text-emerald-700 dark:text-emerald-400 hover:underline font-bold"
                >
                  {detail.rating.count} {language === "bn" ? "টি কাস্টমার রিভিউ" : "Verified Buyer Reviews"}
                </button>

                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-medium">
                  <Eye className="w-3 h-3 text-emerald-500" />
                  <span>14 people viewing this</span>
                </span>
              </div>
            </div>

            {/* Price Block */}
            <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between transition-colors">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white font-mono">
                    {formatMoney(selectedVariant.selling_price, language)}
                  </span>
                  {selectedVariant.regular_price.amount > selectedVariant.selling_price.amount && (
                    <span className="text-sm sm:text-base text-slate-400 line-through font-mono">
                      {formatMoney(selectedVariant.regular_price, language)}
                    </span>
                  )}
                </div>
                {vatNote && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5" data-testid="product-vat-note">{vatNote}</p>}
              </div>

              {selectedVariant.discount_percent > 0 && (
                <span className="bg-red-600 text-white font-black text-xs px-3 py-1.5 rounded-full shadow-sm animate-pulse">
                  SAVE {selectedVariant.discount_percent}%
                </span>
              )}
            </div>

            {/* Interactive Variant Picker */}
            <VariantPicker product={detail} selectedVariant={selectedVariant} onSelectOption={handleSelectOption} />

            {/* Quantity Stepper & Buy Buttons */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-4">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === "bn" ? "পরিমাণ:" : "Quantity:"}
                </span>
                <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 overflow-hidden shadow-subtle">
                  <button
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  </button>
                  <span className="w-12 text-center text-sm font-bold text-slate-900 dark:text-white font-mono">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                    disabled={quantity >= maxQuantity || !inStock}
                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  </button>
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 font-mono">
                  {selectedVariant.availability.quantity !== null
                    ? `(Stock: ${selectedVariant.availability.quantity} units)`
                    : inStock
                      ? language === "bn" ? "(স্টকে আছে)" : "(In stock)"
                      : language === "bn" ? "(স্টক শেষ)" : "(Out of stock)"}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  onClick={handleAddToCart}
                  disabled={!inStock || isBusy}
                  className="w-full disabled:opacity-50 disabled:cursor-not-allowed bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold py-3.5 px-6 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-sm active:scale-95 border border-slate-700/50"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{t("addToCart")}</span>
                </button>

                <button
                  onClick={handleBuyNow}
                  disabled={!inStock || isBusy}
                  className="w-full disabled:opacity-50 disabled:cursor-not-allowed bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 px-6 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-md hover:shadow-emerald-600/20 active:scale-95"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>{t("buyNow")}</span>
                </button>
              </div>

              {addedToast && (
                <div className="bg-emerald-600 text-white p-3 rounded-xl text-xs font-bold shadow-md flex items-center justify-between animate-in fade-in slide-in-from-top-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Added {quantity} unit(s) to shopping cart!</span>
                  </div>
                  <button
                    onClick={openDrawer}
                    className="underline hover:text-emerald-100"
                  >
                    View Cart
                  </button>
                </div>
              )}
            </div>

            {/* Delivery Estimates Widget */}
            <div className="bg-slate-50 dark:bg-slate-950 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 text-xs space-y-2.5 transition-colors">
              <div className="flex items-center gap-3">
                <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {language === "bn" ? "ডেলিভারি চার্জ ও সময়:" : "Delivery Estimates:"}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400 ml-1.5">
                    Inside Dhaka ৳60 (24h) · Outside Dhaka ৳120 (48-72h)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <RotateCcw className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {returnDays
                      ? language === "bn" ? `${returnDays} দিনের রিটার্ন পলিসি:` : `${returnDays}-Day Hassle-Free Returns:`
                      : language === "bn" ? "রিটার্ন পলিসি:" : "Hassle-Free Returns:"}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400 ml-1.5">
                    {language === "bn" ? "কোন ত্রুটি থাকলে সহজ রিপ্লেসমেন্ট" : "Free reverse pickup if defective or damaged on arrival"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {language === "bn" ? "১০০% অফিসিয়াল ওয়্যারেন্টি:" : "Authentic Guarantee:"}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400 ml-1.5">
                    {language === "bn" ? "বিটিআরসি অনুমোদিত ব্র্যান্ড ওয়ারেন্টি" : "100% Genuine with official manufacturer warranty"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Tabs: Description vs Customer Reviews */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-subtle p-6 sm:p-8 mb-12 transition-colors">
          <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-4 mb-6">
            <button
              onClick={() => setActiveTab("desc")}
              className={`text-sm font-bold pb-2 border-b-2 transition ${
                activeTab === "desc"
                  ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              {language === "bn" ? "পণ্যের বিবরণ ও স্পেসিফিকেশন" : "Description & Specifications"}
            </button>
            <button
              onClick={() => setActiveTab("reviews")}
              className={`text-sm font-bold pb-2 border-b-2 transition flex items-center gap-1.5 ${
                activeTab === "reviews"
                  ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              <span>{language === "bn" ? "গ্রাহক রিভিউ ও রেটিং" : "Customer Reviews"}</span>
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] px-2 py-0.5 rounded-full font-mono">
                {detail.rating.count}
              </span>
            </button>
          </div>

          {activeTab === "desc" ? (
            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-3xl">
              <p>{description}</p>
              <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 mt-4 text-xs">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  {language === "bn" ? "প্রধান বৈশিষ্ট্যসমূহ:" : "Product Specifications:"}
                </h4>
                <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-400">
                  <li>Brand: <strong>{detail.brand?.name_en ?? "-"}</strong></li>
                  <li>Category: <strong>{detail.category?.name_en ?? "-"}</strong></li>
                  <li>SKU: <strong className="font-mono">{selectedVariant.sku}</strong></li>
                  <li>Warranty: <strong>1 Year Official Warranty in Bangladesh</strong></li>
                  <li>Fulfillment: <strong>Nationwide Cash on Delivery across 64 Districts</strong></li>
                </ul>
              </div>
            </div>
          ) : (
            <ProductReviews slug={detail.slug} productId={detail.id} rating={detail.rating.average} reviewCount={detail.rating.count} />
          )}
        </div>

        {/* Related Products Recommendation */}
        <section className="my-10">
          <h2 className="text-xl font-black text-slate-900 dark:text-white mb-6">
            {language === "bn" ? "সংশ্লিষ্ট অন্যান্য পণ্য" : "Related Products You May Like"}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      </>

      {/* High-Converting Sticky Buy Bar (appears when scrolled down) */}
      {showStickyBar && (
        <aside
          aria-label="Sticky product purchase bar"
          className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 py-3 px-4 sm:px-6 shadow-2xl animate-in slide-in-from-bottom-2 duration-300"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-11 h-11 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0 hidden sm:block">
                <Image
                  src={images[0]}
                  alt={detail.name_en}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                  {name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Variant: <strong className="text-slate-800 dark:text-slate-200">{variantLabel(detail, selectedVariant, language) || "Standard"}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono font-black text-base sm:text-lg text-emerald-600 dark:text-emerald-400">
                {formatMoney(selectedVariant.selling_price, language)}
              </span>

              <button
                onClick={handleAddToCart}
                disabled={!inStock || isBusy}
                className="disabled:opacity-50 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95 flex items-center gap-1.5"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="hidden sm:inline">{t("addToCart")}</span>
              </button>

              <button
                onClick={handleBuyNow}
                disabled={!inStock || isBusy}
                className="disabled:opacity-50 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition shadow-md hover:shadow-emerald-600/20 active:scale-95 flex items-center gap-1.5"
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>{t("buyNow")}</span>
              </button>
            </div>
          </div>
        </aside>
      )}

    </StoreShell>
  );
}
