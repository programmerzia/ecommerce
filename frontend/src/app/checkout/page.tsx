"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Truck,
  CheckCircle2,
  Lock,
  ArrowRight,
  ChevronRight,
  ShoppingBag,
  ArrowLeft,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { AddressCascader } from "@/components/checkout/AddressCascader";
import { PaymentSelector } from "@/components/checkout/PaymentSelector";
import { BkashSimulatorModal } from "@/components/checkout/BkashSimulatorModal";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";
import { DeliveryQuote, cartItemImage, isBuyable, itemName, itemVariantLabel, poishaToTaka } from "@/lib/api";
import { Address, PaymentMethod, OrderItem } from "@/types";
import { formatPrice } from "@/lib/formatters";

export default function CheckoutPage() {
  const { items: cartLines, subtotal: subtotalMoney, discountTotal, total, coupon, deliveryFee, setDeliveryFee, clearCart, isLoading: cartLoading } = useCart();
  // Boundary until FE-07 (checkout and orders are still mock): lines come from the SERVER cart, sold-out lines are left out,
  // and the API's poisha become the taka the mock order and summary use. The server already did all the pricing.
  const items = cartLines.filter(isBuyable);
  const subtotal = poishaToTaka(subtotalMoney.amount);
  const discount = poishaToTaka(discountTotal.amount);
  const grandTotal = poishaToTaka(total.amount) + deliveryFee; // delivery quote is added here only because there is no /checkout/calculate yet
  const { user } = useAuth();
  const { placeOrder } = useOrders();
  const { language, t } = useLocale();
  const router = useRouter();

  // Contact form state
  const [customerName, setCustomerName] = useState(user?.name || "Ziaur Rahman");
  const [customerPhone, setCustomerPhone] = useState(user?.phone || "01712345678");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "ziaur.rahman@example.com");

  // Address state
  const [address, setAddress] = useState<Address>({
    fullName: user?.name || "Ziaur Rahman",
    phone: user?.phone || "01712345678",
    division: "Dhaka",
    district: "Dhaka (City)",
    upazila: "Dhanmondi",
    streetAddress: "House 42, Road 7/A, Dhanmondi R/A",
    deliveryZone: "inside_dhaka",
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");

  // The delivery quote comes from the API. The cart (still mock) holds the fee in taka, so convert at this boundary only.
  const [deliveryQuote, setDeliveryQuote] = useState<DeliveryQuote | null>(null);
  const codAvailable = deliveryQuote?.cod_available ?? true;
  useEffect(() => {
    if (deliveryQuote) setDeliveryFee(poishaToTaka(deliveryQuote.delivery_charge.amount));
  }, [deliveryQuote]);
  useEffect(() => {
    if (!codAvailable && paymentMethod === "cod") setPaymentMethod("bkash");
  }, [codAvailable, paymentMethod]);
  const [isBkashModalOpen, setIsBkashModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || !deliveryQuote) return;

    if (paymentMethod === "bkash") {
      setIsBkashModalOpen(true);
      return;
    }

    executeOrderCreation();
  };

  const executeOrderCreation = () => {
    setIsSubmitting(true);

    const orderItems: OrderItem[] = items.map((i) => ({
      productId: String(i.product_id),
      variantId: String(i.variant_id),
      sku: i.sku,
      nameEn: i.name_en,
      nameBn: i.name_bn,
      variantLabel: itemVariantLabel(i, "en") || "Standard",
      unitPrice: poishaToTaka(i.unit_price.amount),
      quantity: i.quantity,
      totalPrice: poishaToTaka(i.line_total.amount),
      image: cartItemImage(i),
    }));

    const created = placeOrder({
      customerName,
      customerPhone,
      customerEmail,
      address,
      items: orderItems,
      subtotal,
      deliveryCharge: deliveryFee,
      discount,
      couponCode: coupon?.valid ? coupon.code : undefined,
      grandTotal,
      paymentMethod,
    });

    void clearCart();
    setIsSubmitting(false);
    router.push(`/order-success/${created.id}`);
  };

  const handleBkashSuccess = (trxId: string) => {
    setIsBkashModalOpen(false);
    executeOrderCreation();
  };

  if (items.length === 0 && cartLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
        <Navbar />
        <main className="store-container py-8 flex-1" aria-busy="true">
          <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </main>
        <Footer />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
        <Navbar />
        <main className="max-w-md mx-auto my-16 p-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle text-center space-y-4">
          <ShoppingBag className="w-12 h-12 text-slate-400 dark:text-slate-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {language === "bn" ? "কার্ট খালি থাকায় চেকআউট করা সম্ভব নয়" : "No Items to Checkout"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {language === "bn" ? "অনুগ্রহ করে কার্টে পণ্য যোগ করুন।" : "Please add products to your cart before proceeding to checkout."}
          </p>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2.5 rounded-full transition"
          >
            <span>{language === "bn" ? "শপিং করুন" : "Browse Products"}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />

      <main className="store-container py-8 flex-1">
        {/* Breadcrumb */}
        <nav className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 mb-6">
          <Link href="/" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/cart" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">Cart</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-slate-900 dark:text-white font-semibold">{t("checkout")}</span>
        </nav>

        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {language === "bn" ? "নিরাপদ চেকআউট" : "Express Checkout"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "bn" ? "ঠিকানা প্রদান করুন এবং পেমেন্ট মাধ্যম বেছে নিন" : "Complete your contact details and select payment method"}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-full shadow-subtle">
            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>256-Bit SSL Encrypted</span>
          </div>
        </div>

        <form onSubmit={handlePlaceOrder}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Steps: Contact, Address, Payment */}
            <div className="lg:col-span-7 space-y-6">
              {/* Step 1: Contact Details */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle space-y-4 transition-colors">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-emerald-600 text-white text-xs flex items-center justify-center font-bold">1</span>
                    <span>{language === "bn" ? "গ্রাহকের তথ্য ও মোবাইল নম্বর" : "Customer Contact Details"}</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      {language === "bn" ? "পূর্ণ নাম" : "Full Name"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Tanvir Hossain"
                      className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-medium text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      {language === "bn" ? "মোবাইল নম্বর (এসএমএস ও ডেলিভারি আপডেট)" : "Mobile Phone Number"} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                        +88
                      </span>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="w-full text-xs pl-11 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-mono font-semibold text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === "bn" ? "ইমেইল ঠিকানা (ইনভয়েস পাওয়ার জন্য, ঐচ্ছিক)" : "Email Address (For Invoice Copy, Optional)"}
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Step 2: 3-Tier Address Cascader */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle transition-colors">
                <AddressCascader
                  address={address}
                  onChange={setAddress}
                  onDeliveryQuote={setDeliveryQuote}
                />
              </div>

              {/* Step 3: Payment Method Selector */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle transition-colors">
                <PaymentSelector
                  selectedMethod={paymentMethod}
                  codAvailable={codAvailable}
                  onChange={setPaymentMethod}
                />
              </div>
            </div>

            {/* Right Summary Sidebar */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle p-6 space-y-5 sticky top-28 transition-colors">
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base pb-3 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
                  <span>{language === "bn" ? "অর্ডারের বিবরণ" : "Order Summary"}</span>
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 font-normal">
                    {items.length} items
                  </span>
                </h3>

                {/* Items Mini List */}
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-1">
                  {items.map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={cartItemImage(item)}
                          alt={item.name_en}
                          className="w-10 h-10 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-50 dark:bg-slate-800"
                        />
                        <div className="truncate">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">
                            {itemName(item, language)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{itemVariantLabel(item, language) || "Standard"} × {item.quantity}</p>
                        </div>
                      </div>
                      <span className="font-bold text-slate-900 dark:text-white font-mono shrink-0">
                        {formatPrice(poishaToTaka(item.line_total.amount), language)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Pricing Summary */}
                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <div className="flex justify-between">
                    <span>{t("subtotal")}</span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">{formatPrice(subtotal, language)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                      <span>{t("discount")} {coupon && `(${coupon.code})`}</span>
                      <span className="font-bold font-mono">-{formatPrice(discount, language)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>{t("deliveryCharge")}</span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">
                      {deliveryFee === 0 ? "FREE" : formatPrice(deliveryFee, language)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-black text-slate-950 dark:text-white border-t border-slate-200 dark:border-slate-800 pt-3">
                    <span>{t("total")}</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 text-xl">
                      {formatPrice(grandTotal, language)}
                    </span>
                  </div>
                </div>

                {/* Confirm Order Button */}
                <button
                  type="submit"
                  disabled={isSubmitting || !deliveryQuote}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-4 rounded-xl text-base transition shadow-md hover:shadow-emerald-600/20 active:scale-95 disabled:opacity-50"
                >
                  <ShieldCheck className="w-5 h-5" />
                  <span>
                    {paymentMethod === "bkash"
                      ? language === "bn" ? "বিকাশ দিয়ে পেমেন্ট করুন" : "Pay via bKash"
                      : language === "bn" ? "অর্ডার নিশ্চিত করুন" : "Confirm Order"}
                  </span>
                </button>

                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                  By clicking Confirm Order, you agree to the Terms of Service & Privacy Policy of Vivacom E-Commerce.
                </p>
              </div>
            </div>
          </div>
        </form>
      </main>

      {/* bKash Payment Gateway Simulator Modal */}
      <BkashSimulatorModal
        isOpen={isBkashModalOpen}
        amount={grandTotal}
        onSuccess={handleBkashSuccess}
        onClose={() => setIsBkashModalOpen(false)}
      />

      <Footer />
    </div>
  );
}
