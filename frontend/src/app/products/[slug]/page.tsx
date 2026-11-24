"use client";

import React, { useState, use } from "react";
import Link from "next/link";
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
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { ProductGallery } from "@/components/commerce/ProductGallery";
import { VariantPicker } from "@/components/commerce/VariantPicker";
import { ProductReviews } from "@/components/commerce/ProductReviews";
import { ProductCard } from "@/components/commerce/ProductCard";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import { MOCK_PRODUCTS } from "@/data/mock-products";
import { formatPrice } from "@/lib/formatters";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = use(params);
  const { language, t } = useLocale();
  const { addItem } = useCart();
  const router = useRouter();

  // Find product by slug
  const product = MOCK_PRODUCTS.find((p) => p.slug === resolvedParams.slug) || MOCK_PRODUCTS[0];

  const [selectedVariant, setSelectedVariant] = useState(product.variants[0]);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<"desc" | "reviews">("desc");
  const [copied, setCopied] = useState(false);

  const handleAddToCart = () => {
    addItem(product, selectedVariant, quantity);
  };

  const handleBuyNow = () => {
    addItem(product, selectedVariant, quantity);
    router.push("/checkout");
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const relatedProducts = MOCK_PRODUCTS.filter((p) => p.id !== product.id).slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <CategoryNav />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 w-full py-6 flex-1">
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center space-x-2 text-xs text-slate-500 mb-6 overflow-x-auto whitespace-nowrap">
          <Link href="/" className="hover:text-emerald-600 transition">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/products" className="hover:text-emerald-600 transition">
            Products
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-slate-400">{product.categoryEn}</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-slate-900 font-semibold truncate max-w-xs">
            {language === "bn" ? product.nameBn : product.nameEn}
          </span>
        </nav>

        {/* Product Hero Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-subtle mb-10">
          {/* Gallery Column */}
          <div className="lg:col-span-5">
            <ProductGallery images={product.images} productName={product.nameEn} />
          </div>

          {/* Details & Actions Column */}
          <div className="lg:col-span-7 space-y-5">
            {/* Brand, Share & Title */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                  {product.brand} Official
                </span>
                <button
                  onClick={handleShare}
                  className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 p-1 rounded transition"
                  title="Share product"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{copied ? "Copied!" : "Share"}</span>
                </button>
              </div>

              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight leading-snug">
                {language === "bn" ? product.nameBn : product.nameEn}
              </h1>

              {/* Rating Summary */}
              <div className="flex items-center gap-2 mt-2 text-xs">
                <div className="flex items-center text-amber-500">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.floor(product.rating) ? "fill-current" : "text-slate-200"
                      }`}
                    />
                  ))}
                </div>
                <span className="font-bold text-slate-900 font-mono">{product.rating}</span>
                <span className="text-slate-400">·</span>
                <button
                  onClick={() => setActiveTab("reviews")}
                  className="text-emerald-700 hover:underline font-semibold"
                >
                  {product.reviewCount} {language === "bn" ? "টি কাস্টমার রিভিউ" : "Customer Reviews"}
                </button>
              </div>
            </div>

            {/* Price Block */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="text-2xl sm:text-3xl font-black text-slate-950 font-mono">
                    {formatPrice(selectedVariant.sellingPrice, language)}
                  </span>
                  {selectedVariant.regularPrice > selectedVariant.sellingPrice && (
                    <span className="text-sm sm:text-base text-slate-400 line-through font-mono">
                      {formatPrice(selectedVariant.regularPrice, language)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {language === "bn" ? "ভ্যাট ও ট্যাক্স অন্তর্ভুক্ত" : "Inclusive of all VAT and applicable taxes"}
                </p>
              </div>

              {product.discountPercent && product.discountPercent > 0 && (
                <span className="bg-red-500 text-white font-black text-xs px-3 py-1.5 rounded-full shadow-sm animate-pulse">
                  SAVE {product.discountPercent}%
                </span>
              )}
            </div>

            {/* Interactive Variant Picker */}
            <VariantPicker
              variants={product.variants}
              selectedVariant={selectedVariant}
              onSelectVariant={setSelectedVariant}
            />

            {/* Quantity Stepper & Buy Buttons */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-4">
                <span className="text-xs font-semibold text-slate-700">
                  {language === "bn" ? "পরিমাণ:" : "Quantity:"}
                </span>
                <div className="flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden shadow-subtle">
                  <button
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="p-2 hover:bg-slate-100 disabled:opacity-40 transition"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4 text-slate-600" />
                  </button>
                  <span className="w-12 text-center text-sm font-bold text-slate-900 font-mono">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity((q) => Math.min(selectedVariant.stock, q + 1))}
                    disabled={quantity >= selectedVariant.stock}
                    className="p-2 hover:bg-slate-100 disabled:opacity-40 transition"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4 text-slate-600" />
                  </button>
                </div>
                <span className="text-xs text-slate-400">
                  (Max {selectedVariant.stock} units)
                </span>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  onClick={handleAddToCart}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 px-6 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-sm active:scale-95"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{t("addToCart")}</span>
                </button>

                <button
                  onClick={handleBuyNow}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 px-6 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-md hover:shadow-emerald-600/20 active:scale-95"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>{t("buyNow")}</span>
                </button>
              </div>
            </div>

            {/* Delivery Estimates Widget */}
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs space-y-2.5">
              <div className="flex items-center gap-3">
                <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900">
                    {language === "bn" ? "ডেলিভারি চার্জ ও সময়:" : "Delivery Estimates:"}
                  </span>
                  <span className="text-slate-600 ml-1.5">
                    Inside Dhaka ৳60 (24h) · Outside Dhaka ৳120 (48-72h)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <RotateCcw className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900">
                    {language === "bn" ? "৭ দিনের রিটার্ন পলিসি:" : "7-Day Hassle-Free Returns:"}
                  </span>
                  <span className="text-slate-600 ml-1.5">
                    {language === "bn" ? "কোন ত্রুটি থাকলে সহজ রিপ্লেসমেন্ট" : "Free replacement if damaged/defective on arrival"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900">
                    {language === "bn" ? "১০০% অফিসিয়াল ওয়্যারেন্টি:" : "Authentic Guarantee:"}
                  </span>
                  <span className="text-slate-600 ml-1.5">
                    {language === "bn" ? "বিটিআরসি অনুমোদিত ব্র্যান্ড ওয়ারেন্টি" : "100% Genuine with manufacturer warranty"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Tabs: Description vs Customer Reviews */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-subtle p-6 sm:p-8 mb-12">
          <div className="flex items-center gap-4 border-b border-slate-200 pb-4 mb-6">
            <button
              onClick={() => setActiveTab("desc")}
              className={`text-sm font-bold pb-2 border-b-2 transition ${
                activeTab === "desc"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {language === "bn" ? "পণ্যের বিবরণ ও স্পেসিফিকেশন" : "Description & Specifications"}
            </button>
            <button
              onClick={() => setActiveTab("reviews")}
              className={`text-sm font-bold pb-2 border-b-2 transition flex items-center gap-1.5 ${
                activeTab === "reviews"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>{language === "bn" ? "গ্রাহক রিভিউ ও রেটিং" : "Customer Reviews"}</span>
              <span className="bg-slate-100 text-slate-600 text-[11px] px-2 py-0.5 rounded-full font-mono">
                {product.reviewCount}
              </span>
            </button>
          </div>

          {activeTab === "desc" ? (
            <div className="space-y-4 text-sm text-slate-700 leading-relaxed max-w-3xl">
              <p>{language === "bn" ? product.descriptionBn : product.descriptionEn}</p>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 mt-4 text-xs">
                <h4 className="font-bold text-slate-900">
                  {language === "bn" ? "প্রধান বৈশিষ্ট্যসমূহ:" : "Product Specifications:"}
                </h4>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>Brand: <strong>{product.brand}</strong></li>
                  <li>Category: <strong>{product.categoryEn}</strong></li>
                  <li>SKU: <strong className="font-mono">{selectedVariant.sku}</strong></li>
                  <li>Warranty: <strong>1 Year Official Warranty</strong></li>
                  <li>Delivery: <strong>Nationwide Cash on Delivery across 64 Districts</strong></li>
                </ul>
              </div>
            </div>
          ) : (
            <ProductReviews
              reviews={product.reviews}
              rating={product.rating}
              reviewCount={product.reviewCount}
            />
          )}
        </div>

        {/* Related Products Recommendation */}
        <section className="my-10">
          <h2 className="text-xl font-black text-slate-900 mb-6">
            {language === "bn" ? "সংশ্লিষ্ট অন্যান্য পণ্য" : "Related Products You May Like"}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      </main>

      <CartDrawer />
      <WhatsAppButton />
      <Footer />
    </div>
  );
}
