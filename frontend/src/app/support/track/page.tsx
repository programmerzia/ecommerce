"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { TicketStatusPill, TicketThread } from "@/components/support/TicketThread";
import { FieldError, inputClass, labelClass, primaryButton } from "@/components/admin/ui";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import { ApiError, classifySupportError, pick, supportApi, supportFailureText, type Ticket } from "@/lib/api";

export default function TrackTicketPage() {
  const { language } = useLocale();
  const bn = language === "bn";
  const [number, setNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState<Ticket | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!/^TKT-[A-Z0-9]{8}$/i.test(number.trim())) next.number = bn ? "টিকিট নম্বর দিন, যেমন TKT-7KQ2M9XD।" : "Enter the ticket number, e.g. TKT-7KQ2M9XD.";
    if (phone.trim().length < 10) next.phone = bn ? "টিকিট খোলার সময়ের মোবাইল নম্বর দিন।" : "Enter the mobile number you used.";
    setErrors(next);
    setFailure(null);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    setTicket(null);
    try {
      setTicket(await supportApi.lookup(number, phone));
    } catch (err) {
      const kind = classifySupportError(err);
      setFailure(supportFailureText(kind, language) ?? (err instanceof ApiError ? err.message : bn ? "খুঁজে পাওয়া যায়নি। আবার চেষ্টা করুন।" : "Could not look this up. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 w-full py-8 flex-1 space-y-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Search className="w-6 h-6 text-emerald-600" /> {bn ? "টিকিট ট্র্যাক করুন" : "Track a support ticket"}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{bn ? "টিকিট নম্বর ও মোবাইল নম্বর দিয়ে অবস্থা দেখুন।" : "Use your ticket number and the phone you gave us."}</p>
        </div>

        <form onSubmit={submit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-xs" noValidate data-testid="track-form">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass} htmlFor="t-number">{bn ? "টিকিট নম্বর" : "Ticket number"}</label>
              <input id="t-number" value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())} placeholder="TKT-XXXXXXXX" className={`${inputClass} font-mono`} />
              <FieldError message={errors.number} />
            </div>
            <div>
              <label className={labelClass} htmlFor="t-phone">{bn ? "মোবাইল নম্বর" : "Mobile number"}</label>
              <input id="t-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className={`${inputClass} font-mono`} />
              <FieldError message={errors.phone} />
            </div>
          </div>
          {failure && <p className="text-rose-600 dark:text-rose-400 font-semibold" role="alert" data-testid="track-error">{failure}</p>}
          <div className="flex justify-end">
            <button type="submit" disabled={busy} className={primaryButton} data-testid="track-submit">{busy ? (bn ? "খোঁজা হচ্ছে..." : "Looking up...") : bn ? "খুঁজুন" : "Find ticket"}</button>
          </div>
        </form>

        {ticket && (
          <section className="space-y-4" data-testid="track-result">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono font-black text-emerald-700 dark:text-emerald-400">{ticket.ticket_number}</span>
                <TicketStatusPill status={ticket.status} />
              </div>
              <p className="font-extrabold text-sm">{ticket.subject}</p>
              <p className="text-slate-500 dark:text-slate-400">
                {pick(ticket.category, language)} · {formatDate(ticket.created_at, language)}
                {ticket.order && ` · #${ticket.order.order_number}`}
              </p>
            </div>
            <TicketThread ticket={ticket} />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {bn ? "উত্তর দিতে বা নতুন বার্তা পাঠাতে " : "To reply, "}
              <Link href="/contact" className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline">{bn ? "যোগাযোগ পাতা ব্যবহার করুন" : "send a new message from the contact page"}</Link>
              {bn ? " বা সাইন ইন করুন।" : " or sign in to your account."}
            </p>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
