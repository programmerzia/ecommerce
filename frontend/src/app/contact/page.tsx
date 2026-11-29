"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, LifeBuoy, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PhotoPicker, type PickedPhoto } from "@/components/common/PhotoPicker";
import { FieldError, inputClass, labelClass, primaryButton } from "@/components/admin/ui";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { ApiError, MAX_ATTACHMENTS, TICKET_CATEGORIES, classifySupportError, contactFormToPayload, emptyContactForm, ordersApi, pick, storeAddressFor, storeNameFor, supportApi, supportFailureText, type ContactForm, type OrderSummary, type Ticket } from "@/lib/api";

export default function ContactPage() {
  const { language } = useLocale();
  const { user } = useAuth();
  const settings = useStoreSettings();
  const bn = language === "bn";
  const storeName = storeNameFor(settings, language);
  const address = storeAddressFor(settings, language);

  const [form, setForm] = useState<ContactForm>(emptyContactForm());
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [orderId, setOrderId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Ticket | null>(null);

  // A signed-in customer picks the order from their own list: no number to type, no phone to prove.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    ordersApi
      .list(1, 20)
      .then((r) => !cancelled && setOrders(r.items))
      .catch(() => {
        // the order field is optional
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const set = <K extends keyof ContactForm>(key: K, value: ContactForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const signedIn = !!user;
    const checked = contactFormToPayload(form, { signedIn, language });
    if (!checked.ok) return setErrors(checked.errors);
    setErrors({});
    setFormError(null);
    setBusy(true);
    try {
      // A guest gives an order number: the phone they gave proves it is theirs, and the lookup yields the order's id.
      let publicId: string | null = signedIn ? orderId || null : null;
      if (!signedIn && form.orderNumber.trim()) {
        try {
          publicId = (await ordersApi.track(form.orderNumber, form.phone)).id;
        } catch (err) {
          if (err instanceof ApiError && (err.status === 404 || err.code === "NOT_FOUND")) {
            setErrors({ order: bn ? "এই ফোন নম্বরে এই অর্ডার নম্বর পাওয়া যায়নি।" : "We could not find that order number for this phone." });
            return;
          }
          throw err;
        }
      }
      const result = contactFormToPayload(form, { signedIn, orderPublicId: publicId, attachmentIds: photos.map((p) => p.id), language });
      if (!result.ok) return setErrors(result.errors);
      setDone(await supportApi.create(result.payload));
    } catch (err) {
      const kind = classifySupportError(err);
      const known = supportFailureText(kind, language);
      if (known) setFormError(known);
      else if (err instanceof ApiError && kind === "validation") {
        const fields: Record<string, string> = {};
        for (const f of ["name", "phone", "category", "subject", "message", "order_public_id", "attachments"]) {
          const msg = err.fieldError(f);
          if (msg) fields[f === "order_public_id" ? "order" : f] = msg;
        }
        setErrors(fields);
        if (Object.keys(fields).length === 0) setFormError(err.message);
      } else setFormError(err instanceof ApiError ? err.message : bn ? "বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।" : "Could not send your message. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 w-full py-8 flex-1">
        <div className="mb-6">
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-emerald-600" /> {bn ? "যোগাযোগ ও সহায়তা" : "Contact & Support"}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{bn ? "প্রশ্ন বা সমস্যা জানান, আমরা উত্তর দেব।" : "Tell us what you need and we will get back to you."}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            {done ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-300 dark:border-emerald-800 p-8 text-center space-y-3" role="status" data-testid="contact-success">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h2 className="text-lg font-extrabold">{bn ? "আপনার বার্তা পাঠানো হয়েছে" : "Your message has been sent"}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "টিকিট নম্বরটি সংরক্ষণ করুন। এটি দিয়ে অবস্থা দেখতে পারবেন।" : "Keep this ticket number. You can use it to check progress."}</p>
                <p className="font-mono font-black text-2xl text-emerald-700 dark:text-emerald-400 tracking-wider" data-testid="ticket-number">{done.ticket_number}</p>
                <div className="flex justify-center gap-4 text-xs font-bold pt-2">
                  {user ? (
                    <Link href={`/account/support/${done.id}`} className="text-emerald-600 dark:text-emerald-400 hover:underline">{bn ? "টিকিট দেখুন" : "View ticket"}</Link>
                  ) : (
                    <Link href="/support/track" className="text-emerald-600 dark:text-emerald-400 hover:underline">{bn ? "টিকিট ট্র্যাক করুন" : "Track this ticket"}</Link>
                  )}
                  <button type="button" onClick={() => { setDone(null); setForm(emptyContactForm()); setPhotos([]); setOrderId(""); }} className="text-slate-500 hover:underline">
                    {bn ? "আরেকটি বার্তা" : "Send another"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-xs" data-testid="contact-form" noValidate>
                {user ? (
                  <p className="text-slate-500 dark:text-slate-400">
                    {bn ? "পাঠানো হচ্ছে" : "Sending as"} <strong className="text-slate-800 dark:text-slate-200">{user.name || user.phone}</strong> ({user.phone})
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass} htmlFor="c-name">{bn ? "আপনার নাম" : "Your name"} *</label>
                      <input id="c-name" value={form.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" className={inputClass} />
                      <FieldError message={errors.name} />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="c-phone">{bn ? "মোবাইল নম্বর" : "Mobile number"} *</label>
                      <input id="c-phone" type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="01XXXXXXXXX" autoComplete="tel" className={`${inputClass} font-mono`} />
                      <FieldError message={errors.phone} />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass} htmlFor="c-category">{bn ? "বিষয়" : "Topic"} *</label>
                    <select id="c-category" value={form.category} onChange={(e) => set("category", e.target.value as ContactForm["category"])} className={inputClass}>
                      <option value="">{bn ? "বেছে নিন" : "Choose a topic"}</option>
                      {TICKET_CATEGORIES.map((c) => (
                        <option key={c.code} value={c.code}>{pick(c, language)}</option>
                      ))}
                    </select>
                    <FieldError message={errors.category} />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="c-order">{bn ? "অর্ডার (ঐচ্ছিক)" : "Order (optional)"}</label>
                    {user ? (
                      <select id="c-order" value={orderId} onChange={(e) => setOrderId(e.target.value)} className={inputClass}>
                        <option value="">{bn ? "কোনো অর্ডার নয়" : "Not about an order"}</option>
                        {orders.map((o) => (
                          <option key={o.id} value={o.id}>#{o.order_number}</option>
                        ))}
                      </select>
                    ) : (
                      <input id="c-order" value={form.orderNumber} onChange={(e) => set("orderNumber", e.target.value)} placeholder="ORD-XXXXXXXX" className={`${inputClass} font-mono`} />
                    )}
                    <FieldError message={errors.order} />
                  </div>
                </div>

                <div>
                  <label className={labelClass} htmlFor="c-subject">{bn ? "বিষয়ের শিরোনাম" : "Subject"} *</label>
                  <input id="c-subject" value={form.subject} maxLength={200} onChange={(e) => set("subject", e.target.value)} className={inputClass} />
                  <FieldError message={errors.subject} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="c-message">{bn ? "বার্তা" : "Message"} *</label>
                  <textarea id="c-message" rows={5} value={form.message} maxLength={5000} onChange={(e) => set("message", e.target.value)} className={inputClass} />
                  <FieldError message={errors.message} />
                </div>

                {user ? (
                  <div>
                    <PhotoPicker purpose="support" value={photos} onChange={setPhotos} max={MAX_ATTACHMENTS} label={bn ? "ছবি সংযুক্ত করুন (ঐচ্ছিক)" : "Attach photos (optional)"} disabled={busy} />
                    <FieldError message={errors.attachments} />
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{bn ? "ছবি সংযুক্ত করতে সাইন ইন করুন।" : "Sign in if you want to attach photos."}</p>
                )}

                {formError && <p className="text-rose-600 dark:text-rose-400 font-semibold" role="alert" data-testid="contact-error">{formError}</p>}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Link href="/support/track" className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline">{bn ? "আগের টিকিট ট্র্যাক করুন" : "Track an existing ticket"}</Link>
                  <button type="submit" disabled={busy} className={primaryButton} data-testid="contact-submit">
                    {busy ? (bn ? "পাঠানো হচ্ছে..." : "Sending...") : bn ? "বার্তা পাঠান" : "Send message"}
                  </button>
                </div>
              </form>
            )}
          </div>

          <aside className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-xs h-fit" data-testid="store-contact">
            <h2 className="font-extrabold text-sm">{storeName}</h2>
            {settings.store_phone && (
              <a href={`tel:${settings.store_phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 hover:text-emerald-600">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0" /> {settings.store_phone}
              </a>
            )}
            {settings.whatsapp_number && (
              <a href={`https://wa.me/${settings.whatsapp_number.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-emerald-600">
                <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" /> WhatsApp
              </a>
            )}
            {settings.store_email && (
              <a href={`mailto:${settings.store_email}`} className="flex items-center gap-2 hover:text-emerald-600">
                <Mail className="w-4 h-4 text-emerald-600 shrink-0" /> {settings.store_email}
              </a>
            )}
            {address && (
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> {address}
              </p>
            )}
            <p className="flex items-start gap-2 text-slate-500 dark:text-slate-400">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" /> {bn ? "আমরা সাধারণত এক কর্মদিবসের মধ্যে উত্তর দিই।" : "We usually reply within one working day."}
            </p>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
}
