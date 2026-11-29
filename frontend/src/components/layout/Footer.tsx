"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, Phone, MapPin, Send, CheckCircle2, Globe } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { cms, pickLanguage, type PageLink } from "@/lib/api/cms";
import { socialLinks, storeAddressFor, storeNameFor } from "@/lib/api/settings";
import { StoreLogo } from "@/components/layout/StoreLogo";

/** The published pages are read once per tab and shared by every footer on screen. */
let pageLinksCache: PageLink[] | null = null;

function usePageLinks(): PageLink[] {
  const [links, setLinks] = useState<PageLink[]>(pageLinksCache ?? []);
  useEffect(() => {
    if (pageLinksCache) return;
    let cancelled = false;
    cms
      .pages()
      .then((result) => {
        pageLinksCache = result;
        if (!cancelled) setLinks(result);
      })
      .catch(() => {
        // no links when the list cannot be read; the rest of the footer still works
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return links;
}

export function Footer() {
  const { language } = useLocale();
  const pageLinks = usePageLinks();
  const settings = useStoreSettings();
  const storeName = storeNameFor(settings, language);
  const address = storeAddressFor(settings, language);
  const social = socialLinks(settings);
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail("");
      setTimeout(() => setSubscribed(false), 5000);
    }
  };

  return (
    <footer className="bg-slate-900 dark:bg-slate-950 text-slate-400 text-sm mt-auto border-t border-slate-800">
      {/* Upper Newsletter Section */}
      <div className="border-b border-slate-800 py-10">
        <div className="store-container">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="text-lg font-bold text-white">
                {language === "bn" ? "এক্সক্লুসিভ অফার ও ডিসকাউন্টের খবর পান" : "Subscribe for VIP Deals & Exclusive Discounts"}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {language === "bn" ? "কোন স্প্যাম নয়, শুধুমাত্র সেরা ক্যাম্পেইন ও নতুন পণ্যের আপডেট।" : "No spam. Only curated flash sales, promotional codes, and new arrivals."}
              </p>
            </div>

            <form onSubmit={handleSubscribe} className="flex items-center gap-2 w-full md:w-auto">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={language === "bn" ? "আপনার ইমেইল দিন..." : "Enter your email..."}
                className="bg-slate-800 border border-slate-700 text-white placeholder-slate-500 px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:border-emerald-500 w-full sm:w-72"
              />
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2.5 rounded-lg text-sm transition flex items-center gap-1.5 shrink-0"
              >
                <span>{language === "bn" ? "যুক্ত হন" : "Subscribe"}</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
          {subscribed && (
            <p className="text-emerald-400 text-xs font-semibold mt-3 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {language === "bn" ? "ধন্যবাদ! আপনি সফলভাবে যুক্ত হয়েছেন।" : "Thank you! You are now subscribed to our exclusive offers."}
            </p>
          )}
        </div>
      </div>

      {/* Main Links Grid */}
      <div className="store-container py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-2">
              <StoreLogo size="sm" />
              <span className="font-extrabold text-xl text-white tracking-tight">{storeName}</span>
            </Link>
            <p className="text-xs text-slate-400 leading-relaxed pr-6">
              {language === "bn"
                ? `${storeName}: সারা বাংলাদেশে ক্যাশ অন ডেলিভারি, বিকাশ ও নগদে পেমেন্ট এবং সহজ রিটার্নের সুবিধা সহ আপনার অনলাইন শপ।`
                : `${storeName} delivers across Bangladesh with Cash on Delivery, bKash and Nagad payments, and easy returns.`}
            </p>
            <div className="space-y-2 text-xs">
              {address && (
                <div className="flex items-center gap-2" data-testid="footer-address">
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{address}</span>
                </div>
              )}
              {settings.store_phone && (
                <div className="flex items-center gap-2" data-testid="footer-phone">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <a href={`tel:${settings.store_phone.replace(/[^\d+]/g, "")}`} className="hover:text-emerald-400">
                    {language === "bn" ? "হেল্পলাইন" : "Helpline"}: {settings.store_phone}
                  </a>
                </div>
              )}
              {settings.store_email && (
                <div className="flex items-center gap-2" data-testid="footer-email">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                  <a href={`mailto:${settings.store_email}`} className="hover:text-emerald-400">{settings.store_email}</a>
                </div>
              )}
              {social.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1" data-testid="footer-social">
                  {social.map((l) => (
                    <a key={l.key} href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 bg-slate-800 border border-slate-700 hover:border-emerald-500 text-slate-300 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition">
                      <Globe className="w-3 h-3" /> {l.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Customer Care */}
          <div>
            <h4 className="text-white font-bold text-sm mb-3">
              {language === "bn" ? "গ্রাহক সেবা" : "Customer Care"}
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/track-order" className="hover:text-emerald-400 transition">{language === "bn" ? "অর্ডার ট্র্যাকিং" : "Track Order"}</Link></li>
              <li><Link href="/account/orders" className="hover:text-emerald-400 transition">{language === "bn" ? "অর্ডার হিস্ট্রি" : "Order History"}</Link></li>
              <li><Link href="/contact" className="hover:text-emerald-400 transition">{language === "bn" ? "যোগাযোগ ও সহায়তা" : "Contact & Help"}</Link></li>
              <li><Link href="/support/track" className="hover:text-emerald-400 transition">{language === "bn" ? "টিকিট ট্র্যাক করুন" : "Track a Ticket"}</Link></li>
              {pageLinks.map((page) => (
                <li key={page.slug}>
                  <Link href={`/pages/${page.slug}`} className="hover:text-emerald-400 transition">
                    {pickLanguage(page.title_en, page.title_bn, language)}
                  </Link>
                </li>
              ))}
              <li><Link href="/account" className="hover:text-emerald-400 transition">{language === "bn" ? "আমার প্রোফাইল" : "My Account"}</Link></li>
            </ul>
          </div>

          {/* Quick Shop */}
          <div>
            <h4 className="text-white font-bold text-sm mb-3">
              {language === "bn" ? "জনপ্রিয় ক্যাটাগরি" : "Top Categories"}
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/products?category=smartphones" className="hover:text-emerald-400 transition">{language === "bn" ? "স্মার্টফোন ও ট্যাবলেট" : "Smartphones & Tablets"}</Link></li>
              <li><Link href="/products?category=audio" className="hover:text-emerald-400 transition">{language === "bn" ? "অডিও ও হেডফোন" : "Audio & Headphones"}</Link></li>
              <li><Link href="/products?category=mens-fashion" className="hover:text-emerald-400 transition">{language === "bn" ? "ফেস্টিভ পাঞ্জাবি" : "Festive Panjabi"}</Link></li>
              <li><Link href="/products?category=womens-fashion" className="hover:text-emerald-400 transition">{language === "bn" ? "ঐতিহ্যবাহী জামদানি শাড়ি" : "Handloom Jamdani"}</Link></li>
              <li><Link href="/products?category=computers" className="hover:text-emerald-400 transition">{language === "bn" ? "মেকানিক্যাল কিবোর্ড" : "Mechanical Keyboards"}</Link></li>
            </ul>
          </div>

          {/* Payment & Logistics Badges */}
          <div>
            <h4 className="text-white font-bold text-sm mb-3">
              {language === "bn" ? "পেমেন্ট পার্টনার" : "Accepted Payments"}
            </h4>
            <div className="flex flex-wrap gap-1.5 mb-4">
              <span className="bg-[#E2136E] text-white text-[10px] font-extrabold px-2.5 py-1 rounded">bKash</span>
              <span className="bg-[#F7931E] text-white text-[10px] font-extrabold px-2.5 py-1 rounded">Nagad</span>
              <span className="bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded">COD</span>
              <span className="bg-blue-800 text-white text-[10px] font-bold px-2 py-1 rounded">VISA</span>
              <span className="bg-red-700 text-white text-[10px] font-bold px-2 py-1 rounded">Mastercard</span>
            </div>

            <h4 className="text-white font-bold text-sm mb-2 mt-4">
              {language === "bn" ? "লজিস্টিক পার্টনার" : "Courier Logistics"}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              <span className="bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-semibold px-2.5 py-1 rounded">Steadfast</span>
              <span className="bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-semibold px-2.5 py-1 rounded">Pathao Courier</span>
              <span className="bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-semibold px-2.5 py-1 rounded">REDX</span>
            </div>
          </div>
        </div>
      </div>

      {/* Copyright Subfooter */}
      <div className="border-t border-slate-800 py-4 bg-slate-950 text-xs">
        <div className="store-container flex flex-col sm:flex-row items-center justify-between gap-2 text-slate-500">
          <p>© {new Date().getFullYear()} {storeName}. All rights reserved.</p>
          <div className="flex items-center space-x-4">
            <Link href="/admin" className="text-emerald-500 hover:underline">Admin Console</Link>
            <span>·</span>
            <span>Made for Bangladesh Commerce</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
