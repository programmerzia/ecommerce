"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Lock,
  ArrowRight,
  ChevronRight,
  ShoppingBag,
  AlertCircle,
  Truck,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { AddressCascader } from "@/components/checkout/AddressCascader";
import { PaymentSelector } from "@/components/checkout/PaymentSelector";
import { SavedAddressPicker } from "@/components/checkout/SavedAddressPicker";
import { etaLabel } from "@/components/checkout/address-logic";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import {
  addressesApi,
  ADDRESS_LIMIT,
  checkoutApi,
  classifyCheckoutError,
  isAlreadySaved,
  pickCheckoutAddress,
  couponErrorText,
  createAttemptKeys,
  failureText,
  formatMoney,
  vatLine,
  cartItemImage,
  itemName,
  itemVariantLabel,
  receiptStore,
  validationByField,
  type CheckoutFailure,
  type CheckoutQuote,
  type PaymentMethodInfo,
  type PlaceOrderBody,
  type SavedAddress,
} from "@/lib/api";
import { Address, PaymentMethod } from "@/types";

const inputClass =
  "w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-medium text-slate-900 dark:text-white";

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1" role="alert">
      {message}
    </p>
  ) : null;
}

function Banner({ children, tone = "error", testId }: { children: React.ReactNode; tone?: "error" | "warn"; testId?: string }) {
  const palette =
    tone === "warn"
      ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200"
      : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-300";
  return (
    <div className={`${palette} border p-3 rounded-xl text-xs flex items-start gap-2`} role="alert" data-testid={testId}>
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="space-y-1.5 min-w-0">{children}</div>
    </div>
  );
}

export default function CheckoutPage() {
  const { items: cartLines, cart, isLoading: cartLoading, refresh: refreshCart, removeCoupon, isBusy: cartBusy } = useCart();
  const { user, isLoading: authLoading, updateProfile } = useAuth();
  const { language, t } = useLocale();
  const bn = language === "bn";
  const router = useRouter();

  // Contact: signed-in customers start from their account, guests from nothing. No placeholder data is posted.
  const [customerName, setCustomerName] = useState(user?.name ?? "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? "");
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? "");
  useEffect(() => {
    if (!user) return;
    setCustomerName((v) => v || user.name || "");
    setCustomerPhone((v) => v || user.phone || "");
    setCustomerEmail((v) => v || user.email || "");
  }, [user]);

  const [address, setAddress] = useState<Address>({
    fullName: "",
    phone: "",
    division: "",
    district: "",
    upazila: "",
    streetAddress: "",
    deliveryZone: "inside_dhaka",
  });
  const upazilaId = address.upazilaId ?? null;

  // Saved addresses (signed-in customers): the default is preselected and fills the inline form below.
  const [saved, setSaved] = useState<SavedAddress[]>([]);
  const [savedId, setSavedId] = useState<string | null>(null);
  /** Remounts the area selects so they start on a picked address. */
  const [cascaderKey, setCascaderKey] = useState(0);
  const [saveForLater, setSaveForLater] = useState(false);
  const preselected = useRef(false);

  const pickSaved = useCallback((a: SavedAddress | null) => {
    setSavedId(a?.id ?? null);
    if (a) {
      setAddress((prev) => ({ ...prev, divisionId: a.division.id, districtId: a.district.id, upazilaId: a.upazila.id, streetAddress: a.address_line }));
      // A customer without a profile name still gets Full Name filled from the address they picked.
      setCustomerName((v) => v || a.recipient_name || "");
      setCascaderKey((k) => k + 1);
      setSaveForLater(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setSaved([]);
      setSavedId(null);
      return;
    }
    let cancelled = false;
    addressesApi
      .list()
      .then((list) => {
        if (cancelled) return;
        setSaved(list);
        const first = pickCheckoutAddress(list);
        if (first && !preselected.current) {
          preselected.current = true;
          pickSaved(first);
        }
      })
      .catch(() => {
        // the inline form still works without the saved list
      });
    return () => {
      cancelled = true;
    };
  }, [user, pickSaved]);

  const selectedSaved = saved.find((a) => a.id === savedId) ?? null;
  // Editing the area or street after picking a saved address makes it a different address.
  useEffect(() => {
    if (selectedSaved && (address.upazilaId !== selectedSaved.upazila.id || address.streetAddress !== selectedSaved.address_line)) setSavedId(null);
  }, [address.upazilaId, address.streetAddress, selectedSaved]);
  const canOfferSave = !!user && saved.length < ADDRESS_LIMIT && !savedId && !!address.streetAddress.trim() && !isAlreadySaved(saved, { upazilaId, addressLine: address.streetAddress, phone: customerPhone });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [methods, setMethods] = useState<PaymentMethodInfo[] | null>(null);
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteFailure, setQuoteFailure] = useState<CheckoutFailure | null>(null);
  /** Set after CHECKOUT_TOTAL_CHANGED: the total the shopper last saw, until they confirm the new one. */
    const [pending, setPending] = useState<{ from: CheckoutQuote["grand_total"] } | null>(null);
  /** Bumped to force the quote and the method list to be read again (after a stock or COD error, or a retry). */
  const [reload, setReload] = useState(0);

  // The cart itself is read-only here. Lines that cannot be bought are not in the quote.
  const hasLines = cartLines.some((l) => l.in_stock && l.quantity > 0);

  // Payment methods for the area. An unavailable method stays visible with its reason.
  useEffect(() => {
    if (upazilaId === null || !hasLines) return;
    const controller = new AbortController();
    checkoutApi
      .paymentMethods(upazilaId, controller.signal)
      .then((res) => {
        setMethods(res.methods);
        // Move off a method the server will not take.
        setPaymentMethod((current) => {
          const chosen = res.methods.find((m) => m.code === current);
          if (chosen?.available) return current;
          return res.methods.find((m) => m.available)?.code ?? current;
        });
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        setMethods(null);
        setQuoteFailure(classifyCheckoutError(e));
      });
    return () => controller.abort();
  }, [upazilaId, hasLines, cart, reload]);

  // The quote: the server prices everything, again whenever the area, the method or the cart changes.
  useEffect(() => {
    if (upazilaId === null || !hasLines) return;
    const controller = new AbortController();
    setQuoteLoading(true);
    checkoutApi
      .calculate(upazilaId, paymentMethod, controller.signal)
      .then((q) => {
        setQuote(q);
        setQuoteFailure(null);
        setPending(null);
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        const failure = classifyCheckoutError(e);
        setQuote(null);
        setQuoteFailure(failure);
        if (failure.kind === "cart_empty") void refreshCart();
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuoteLoading(false);
      });
    return () => controller.abort();
  }, [upazilaId, paymentMethod, hasLines, cart, reload]);

  // A different area or method makes the last attempt's error (and a pending total confirmation) stale.
  useEffect(() => {
    setFailure(null);
    setPending(null);
  }, [upazilaId, paymentMethod]);

  // One key per checkout attempt (see createAttemptKeys): the same request retried keeps its key.
  const keys = useRef(createAttemptKeys()).current;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [failure, setFailure] = useState<CheckoutFailure | null>(null);

  const fieldErrors = failure?.kind === "validation" ? validationByField(failure.fields) : {};
  const quoteIsCurrent = quote !== null && quote.payment_method === paymentMethod && quote.delivery.upazila_id === upazilaId;
  const canSubmit = quoteIsCurrent && !quoteLoading && !isSubmitting && !!address.streetAddress.trim();

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote || !quoteIsCurrent || upazilaId === null || isSubmitting) return;

    const body: PlaceOrderBody = {
      customer: { name: customerName.trim(), phone: customerPhone.trim(), email: customerEmail.trim() || null },
      address: {
        upazila_id: upazilaId,
        address_line: address.streetAddress.trim(),
        landmark: selectedSaved?.landmark ?? null,
        recipient_name: selectedSaved?.recipient_name ?? customerName.trim(),
        phone: selectedSaved?.phone ?? customerPhone.trim(),
      },
      payment_method: paymentMethod,
      expected_total: quote.grand_total,
      note: null,
      channel: "web",
    };

    setIsSubmitting(true);
    setFailure(null);
    try {
      const result = await checkoutApi.placeOrder(body, keys.keyFor(body));
      keys.reset();
      receiptStore.save({
        id: result.order.id,
        order_number: result.order.order_number,
        grand_total: result.order.grand_total,
        payment_method: result.payment.method,
        payment_status: result.payment.status,
        display_status: result.order.display_status,
        placed_at: result.order.placed_at,
        customer_phone: body.customer.phone,
        customer_name: body.customer.name,
        address_line: body.address.address_line,
        area: [address.upazila, address.district].filter(Boolean).join(", "),
      });
      if (saveForLater && canOfferSave) await saveAddressQuietly(body);
      // A customer who signed in with OTP has no name yet: keep the one they typed. Never blocks or fails the order.
      if (user && !user.name.trim() && body.customer.name) {
        try {
          await Promise.race([updateProfile({ name: body.customer.name }), new Promise((resolve) => setTimeout(resolve, 3000))]);
        } catch {
          // the order is placed; the name can be set from the account page
        }
      }
      setPlaced(true); // keeps the page from flashing "no items" while the emptied cart is read back
      void refreshCart();
      if (result.payment.redirect_url) {
        window.location.href = result.payment.redirect_url;
        return;
      }
      router.push(`/order-success/${result.order.id}`);
    } catch (err) {
      const f = classifyCheckoutError(err);
      setFailure(f);
      setIsSubmitting(false);
      if (f.kind === "total_changed") {
        // Show the new total and wait for the shopper: their next click sends it as expected_total (and a new key).
        setPending({ from: body.expected_total });
        setQuote(f.quote);
      } else if (f.kind === "coupon") {
        // The coupon stopped applying (or lost the race for its last use). Nothing was written: re-read the
        // cart and the quote so the summary shows the coupon's state without it, and say why above.
        void refreshCart();
        setReload((n) => n + 1);
      } else if (f.kind === "out_of_stock" || f.kind === "cart_empty") {
        void refreshCart(); // the cart clamps quantities to stock; the quote follows the new cart
      } else if (f.kind === "cod_not_available" || f.kind === "payment_method_unavailable") {
        setReload((n) => n + 1);
      }
    }
  };

  /** "Save this address": never blocks or fails the order, and waits at most 3 seconds so a payment redirect is not held up. */
  const saveAddressQuietly = async (body: PlaceOrderBody) => {
    try {
      await Promise.race([
        addressesApi.create({
          label: "home",
          recipient_name: body.address.recipient_name,
          phone: body.address.phone,
          division_id: address.divisionId,
          district_id: address.districtId,
          upazila_id: body.address.upazila_id,
          address_line: body.address.address_line,
          landmark: body.address.landmark,
          is_default: saved.length === 0,
        }),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    } catch {
      // the order is placed; the address can be saved later from the account page
    }
  };

  // Names for the out-of-stock list come from the cart lines the shopper knows.
  const nameOfVariant = useMemo(() => {
    const map = new Map<number, string>();
    for (const l of cartLines) map.set(l.variant_id, itemName(l, language));
    return map;
  }, [cartLines, language]);

  if (placed) {
    return <div className="min-h-screen bg-slate-50 dark:bg-slate-950" aria-busy="true" />;
  }

  if (!hasLines && (cartLoading || authLoading)) {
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

  if (!hasLines) {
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
            <span>{language === "bn" ? "নিরাপদ চেকআউট" : "Secure Checkout"}</span>
          </div>
        </div>

        <form onSubmit={handlePlaceOrder} noValidate={false}>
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
                      autoComplete="name"
                      className={inputClass}
                    />
                    <FieldError message={fieldErrors.name} />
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
                        autoComplete="tel"
                        className="w-full text-xs pl-11 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 dark:focus:border-emerald-400 outline-none font-mono font-semibold text-slate-900 dark:text-white"
                      />
                    </div>
                    <FieldError message={fieldErrors.phone} />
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
                    className={inputClass}
                  />
                  <FieldError message={fieldErrors.email} />
                </div>
              </div>

              {/* Step 2: 3-Tier Address Cascader */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle transition-colors">
                {saved.length > 0 && <SavedAddressPicker addresses={saved} selectedId={savedId} onSelect={pickSaved} />}
                <AddressCascader
                  key={cascaderKey}
                  address={address}
                  onChange={setAddress}
                  addressError={fieldErrors.address}
                  initial={cascaderKey > 0 && address.divisionId && address.districtId && address.upazilaId ? { divisionId: address.divisionId, districtId: address.districtId, upazilaId: address.upazilaId } : undefined}
                />
                {canOfferSave && (
                  <label className="flex items-center gap-2 mt-4 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer" data-testid="save-address">
                    <input type="checkbox" checked={saveForLater} onChange={(e) => setSaveForLater(e.target.checked)} className="accent-emerald-600" />
                    {bn ? "পরের বার ব্যবহারের জন্য ঠিকানাটি সংরক্ষণ করুন" : "Save this address for next time"}
                  </label>
                )}
              </div>

              {/* Step 3: Payment Method Selector */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle transition-colors">
                <PaymentSelector
                  selectedMethod={paymentMethod}
                  methods={methods}
                  codMinOrder={quote?.cod.min_order ?? null}
                  onChange={setPaymentMethod}
                />
              </div>
            </div>

            {/* Right Summary Sidebar */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle p-6 space-y-5 sticky top-28 transition-colors">
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base pb-3 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
                  <span>{bn ? "অর্ডারের বিবরণ" : "Order Summary"}</span>
                  {quote && (
                    <span className="text-xs font-mono text-slate-400 dark:text-slate-500 font-normal">
                      {quote.item_count} {bn ? "টি পণ্য" : quote.item_count === 1 ? "item" : "items"}
                    </span>
                  )}
                </h3>

                {!quote ? (
                  quoteFailure ? null : <div className="h-40 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />
                ) : (
                  <div className={quoteLoading ? "opacity-60 transition-opacity" : "transition-opacity"} data-testid="checkout-summary">
                    {/* Lines exactly as the server quoted them */}
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-1">
                      {quote.lines.map((line) => (
                        <div key={line.variant_id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={cartItemImage(line)}
                              alt={line.name_en}
                              className="w-10 h-10 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-50 dark:bg-slate-800"
                            />
                            <div className="truncate">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">{itemName(line, language)}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {itemVariantLabel(line, language) || (bn ? "স্ট্যান্ডার্ড" : "Standard")} × {line.quantity}
                              </p>
                            </div>
                          </div>
                          <span className="font-bold text-slate-900 dark:text-white font-mono shrink-0">{formatMoney(line.line_total, language)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-4 mt-2">
                      <div className="flex justify-between">
                        <span>{t("subtotal")}</span>
                        <span className="font-bold text-slate-900 dark:text-white font-mono">{formatMoney(quote.subtotal, language)}</span>
                      </div>
                      {(quote.discount_total.amount > 0 || (quote.coupon?.valid && quote.coupon.free_delivery)) && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium" data-testid="quote-discount">
                          <span>
                            {t("discount")} {quote.coupon?.valid && `(${quote.coupon.code})`}
                          </span>
                          <span className="font-bold font-mono">
                            {quote.discount_total.amount > 0
                              ? `-${formatMoney(quote.discount_total, language)}`
                              : bn ? "ফ্রি ডেলিভারি" : "Free delivery"}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>{t("deliveryCharge")}</span>
                        <span className="font-bold text-slate-900 dark:text-white font-mono" data-testid="delivery-charge">
                          {quote.delivery_charge.amount === 0 ? (bn ? "ফ্রি" : "FREE") : formatMoney(quote.delivery_charge, language)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {bn ? quote.delivery.zone.name_bn : quote.delivery.zone.name_en} · {etaLabel(quote.delivery.eta_days, language)}
                        </span>
                      </p>
                      {quote.free_delivery.applied ? (
                        <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {quote.free_delivery.reason === "coupon"
                            ? bn ? "কুপনে ডেলিভারি ফ্রি" : "Free delivery with your coupon"
                            : bn ? `${formatMoney(quote.free_delivery.threshold, language)} বা বেশি অর্ডারে ডেলিভারি ফ্রি` : `Free delivery on orders of ${formatMoney(quote.free_delivery.threshold, language)} or more`}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {bn ? `${formatMoney(quote.free_delivery.threshold, language)} বা বেশি অর্ডারে ডেলিভারি ফ্রি` : `Free delivery on orders of ${formatMoney(quote.free_delivery.threshold, language)} or more`}
                        </p>
                      )}
                      {(() => {
                        const vat = vatLine(quote, language);
                        return vat ? (
                          <div className={`flex justify-between ${vat.added ? "" : "text-[11px] text-slate-500 dark:text-slate-400"}`} data-testid="vat-line">
                            <span>{vat.label}</span>
                            <span className={`font-mono ${vat.added ? "font-bold text-slate-900 dark:text-white" : ""}`}>{formatMoney(vat.amount, language)}</span>
                          </div>
                        ) : null;
                      })()}
                      <div className="flex justify-between text-base font-black text-slate-950 dark:text-white border-t border-slate-200 dark:border-slate-800 pt-3">
                        <span>{t("total")}</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 text-xl" data-testid="grand-total">
                          {formatMoney(quote.grand_total, language)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* A coupon on the cart that no longer applies: the quote says why, the shopper can drop it */}
                {quote?.coupon && !quote.coupon.valid && failure?.kind !== "coupon" && (
                  <Banner tone="warn" testId="quote-coupon-invalid">
                    <p>
                      <strong className="font-mono">{quote.coupon.code}</strong>:{" "}
                      {couponErrorText({ code: quote.coupon.error_code ?? "COUPON_INVALID", message: quote.coupon.message }, language)}
                    </p>
                    <button type="button" disabled={cartBusy} onClick={() => void removeCoupon()} className="font-bold underline" data-testid="quote-coupon-remove">
                      {bn ? "কুপন বাতিল করুন" : "Remove coupon"}
                    </button>
                  </Banner>
                )}

                {/* States of the quote and of the last place-order attempt */}
                {quoteFailure && (
                  <Banner testId="quote-failure">
                    <p>{failureText(quoteFailure, language)}</p>
                    {(quoteFailure.kind === "network" || quoteFailure.kind === "other") && (
                      <button type="button" onClick={() => setReload((n) => n + 1)} className="font-bold underline">
                        {bn ? "আবার চেষ্টা করুন" : "Try again"}
                      </button>
                    )}
                  </Banner>
                )}

                {failure?.kind === "total_changed" && pending && (
                  <Banner tone="warn" testId="total-changed">
                    <p className="font-bold">
                      {bn
                        ? `মোট মূল্য ${formatMoney(pending.from, language)} থেকে ${formatMoney(failure.quote.grand_total, language)} হয়েছে।`
                        : `The total changed from ${formatMoney(pending.from, language)} to ${formatMoney(failure.quote.grand_total, language)}.`}
                    </p>
                    <p>{bn ? "নতুন মূল্য দেখে নিশ্চিত করুন বা কার্টে ফিরে যান।" : "Review the new total above, then confirm to place the order at this price."}</p>
                  </Banner>
                )}

                {failure?.kind === "out_of_stock" && (
                  <Banner testId="out-of-stock">
                    <p className="font-bold">{failureText(failure, language)}</p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {failure.lines.map((l) => (
                        <li key={l.variant_id}>
                          {nameOfVariant.get(l.variant_id) ?? `#${l.variant_id}`}:{" "}
                          {l.available === 0
                            ? bn ? "স্টক শেষ" : "sold out"
                            : bn ? `মাত্র ${l.available}টি আছে (আপনি চেয়েছেন ${l.requested}টি)` : `only ${l.available} left (you asked for ${l.requested})`}
                        </li>
                      ))}
                    </ul>
                    <Link href="/cart" className="font-bold underline inline-block">
                      {bn ? "কার্টে গিয়ে ঠিক করুন" : "Go back to your cart"}
                    </Link>
                  </Banner>
                )}

                {failure && ["coupon", "cod_not_available", "phone_blocked", "cart_empty", "location_not_serviceable", "payment_method_unavailable", "network", "rate_limited", "validation", "other"].includes(failure.kind) && (
                  <Banner testId={`failure-${failure.kind}`}>
                    <p>{failureText(failure, language)}</p>
                    {failure.kind === "other" && failure.requestId && (
                      <p className="font-mono text-[10px] opacity-80">{bn ? "রেফারেন্স" : "Reference"}: {failure.requestId}</p>
                    )}
                    {failure.kind === "coupon" && (
                      <p className="flex flex-wrap gap-x-3">
                        <button
                          type="button"
                          disabled={cartBusy}
                          onClick={async () => {
                            if (await removeCoupon()) setFailure(null);
                          }}
                          className="font-bold underline"
                          data-testid="failure-coupon-remove"
                        >
                          {bn ? "কুপন বাতিল করে চালিয়ে যান" : "Remove the coupon and continue"}
                        </button>
                        <Link href="/cart" className="font-bold underline">
                          {bn ? "কার্টে ফিরে যান" : "Back to cart"}
                        </Link>
                      </p>
                    )}
                    {failure.kind === "cart_empty" && (
                      <Link href="/products" className="font-bold underline inline-block">
                        {bn ? "শপিং করুন" : "Browse products"}
                      </Link>
                    )}
                  </Banner>
                )}

                {/* Confirm Order Button */}
                <button
                  type="submit"
                  disabled={!canSubmit}
                  data-testid="place-order"
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-4 rounded-xl text-base transition shadow-md hover:shadow-emerald-600/20 active:scale-95 disabled:opacity-50"
                >
                  <ShieldCheck className="w-5 h-5" />
                  <span>
                    {isSubmitting
                      ? bn ? "অর্ডার হচ্ছে..." : "Placing order..."
                      : failure?.kind === "total_changed"
                        ? bn ? "নতুন মূল্যে নিশ্চিত করুন" : "Confirm at the new total"
                        : failure?.kind === "network"
                          ? bn ? "আবার চেষ্টা করুন" : "Try again"
                          : bn ? "অর্ডার নিশ্চিত করুন" : "Confirm Order"}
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

      <Footer />
    </div>
  );
}
