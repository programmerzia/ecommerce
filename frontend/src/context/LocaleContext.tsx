"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { Language } from "@/types";

interface LocaleContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string) => string;
  deliveryDistrict: string;
  setDeliveryDistrict: (district: string) => void;
  isInsideDhaka: boolean;
}

const DICTIONARY: Record<string, { en: string; bn: string }> = {
  // Navigation
  searchPlaceholder: { en: "Search authentic products in Bangladesh...", bn: "বাংলাদেশ জুড়ে আসল পণ্য ও ব্র্যান্ড খুঁজুন..." },
  categories: { en: "Categories", bn: "ক্যাটাগরি" },
  flashSale: { en: "Flash Sale", bn: "ফ্ল্যাশ সেল" },
  trackOrder: { en: "Track Order", bn: "অর্ডার ট্র্যাক" },
  myAccount: { en: "My Account", bn: "আমার অ্যাকাউন্ট" },
  cart: { en: "Cart", bn: "কার্ট" },
  adminPortal: { en: "Admin Operations", bn: "অ্যাডমিন পোর্টাল" },
  
  // Actions
  addToCart: { en: "Add to Cart", bn: "কার্টে যোগ করুন" },
  buyNow: { en: "Buy Now", bn: "এখনই কিনুন" },
  proceedToCheckout: { en: "Proceed to Checkout", bn: "চেকআউটে যান" },
  confirmOrder: { en: "Confirm Order", bn: "অর্ডার নিশ্চিত করুন" },
  viewDetails: { en: "View Details", bn: "বিস্তারিত দেখুন" },
  apply: { en: "Apply", bn: "প্রয়োগ করুন" },
  
  // Checkout & Commerce
  subtotal: { en: "Subtotal", bn: "উপমোট" },
  deliveryCharge: { en: "Delivery Charge", bn: "ডেলিভারি চার্জ" },
  discount: { en: "Discount", bn: "ছাড়" },
  total: { en: "Total Payable", bn: "সর্বমোট প্রদেয়" },
  cashOnDelivery: { en: "Cash on Delivery (COD)", bn: "ক্যাশ অন ডেলিভারি" },
  payOnline: { en: "Online MFS / Card", bn: "বিকাশ / নগদ / কার্ড" },
  insideDhaka: { en: "Inside Dhaka (৳60)", bn: "ঢাকার ভেতরে (৬০ টাকা)" },
  outsideDhaka: { en: "Outside Dhaka (৳120)", bn: "ঢাকার বাইরে (১২০ টাকা)" },
  
  // Trust Badges
  authenticGuarantee: { en: "100% Authentic", bn: "১০০% আসল পণ্যের নিশ্চয়তা" },
  easyReturns: { en: "7-Day Easy Returns", bn: "৭ দিনের সহজ রিটার্ন" },
  fastDelivery: { en: "Nationwide Fast Delivery", bn: "সারা দেশে দ্রুত ডেলিভারি" },
  support247: { en: "Dedicated Support", bn: "সার্বক্ষণিক কাস্টমার সাপোর্ট" },
  
  // Statuses
  inStock: { en: "In Stock", bn: "স্টকে আছে" },
  outOfStock: { en: "Out of Stock", bn: "স্টক শেষ" },
};

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");
  const [deliveryDistrict, setDeliveryDistrictState] = useState<string>("Dhaka");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("bd_ecom_locale") as Language;
      if (saved === "en" || saved === "bn") {
        setLanguageState(saved);
      }
      const savedDistrict = localStorage.getItem("bd_ecom_district");
      if (savedDistrict) {
        setDeliveryDistrictState(savedDistrict);
      }
    } catch {
      // localStorage fallback
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem("bd_ecom_locale", lang);
    } catch {
      // ignore
    }
  };

  const setDeliveryDistrict = (district: string) => {
    setDeliveryDistrictState(district);
    try {
      localStorage.setItem("bd_ecom_district", district);
    } catch {
      // ignore
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "bn" : "en");
  };

  const t = (key: string): string => {
    const entry = DICTIONARY[key];
    if (!entry) return key;
    return language === "bn" ? entry.bn : entry.en;
  };

  return (
    <LocaleContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t,
        deliveryDistrict,
        setDeliveryDistrict,
        isInsideDhaka: deliveryDistrict === "Dhaka",
      }}
    >
      <div className={language === "bn" ? "font-bengali" : "font-sans"} suppressHydrationWarning>
        {children}
      </div>
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale must be used within a LocaleProvider");
  }
  return context;
}
