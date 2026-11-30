"use client";

import React, { useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { storeNameFor, whatsappLink } from "@/lib/api/settings";

export function WhatsAppButton() {
  const { language } = useLocale();
  const [showTooltip, setShowTooltip] = useState(true);

  const settings = useStoreSettings();
  const storeName = storeNameFor(settings, language);
  const href = whatsappLink(
    settings,
    language === "bn" ? `আসসালামু আলাইকুম! ${storeName} থেকে পণ্য সম্পর্কিত তথ্যের জন্য যোগাযোগ করছি।` : `Hello! I am inquiring about products on ${storeName}.`,
  );
  // no number saved in Admin > Settings: nothing to chat with, so no button
  if (!href) return null;

  return (
    <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 flex items-center gap-2">
      {/* Tooltip prompt */}
      {showTooltip && (
        <div className="hidden sm:flex items-center gap-2 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold px-3.5 py-2 rounded-full shadow-floating border border-slate-200 dark:border-slate-800 animate-in slide-in-from-right-4">
          <span>{language === "bn" ? "সাহায্য প্রয়োজন? চ্যাট করুন" : "Need Help? Chat on WhatsApp"}</span>
          <button
            onClick={() => setShowTooltip(false)}
            className="text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
            aria-label="Close tooltip"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Floating Action Button */}
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="w-13 h-13 w-12 h-12 rounded-full bg-[#25D366] hover:bg-[#20ba59] text-white flex items-center justify-center shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 active:scale-95 group relative"
        aria-label="Chat on WhatsApp"
      >
        <span className="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-25"></span>
        <MessageCircle className="w-6 h-6 fill-current" />
      </a>
    </div>
  );
}
