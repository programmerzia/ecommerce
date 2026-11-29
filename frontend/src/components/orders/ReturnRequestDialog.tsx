"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ImagePlus, Undo2, X } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import {
  MAX_RETURN_IMAGES,
  classifyReturnError,
  clampQuantity,
  createAttemptKeys,
  customerUploads,
  emptyReturnForm,
  formatMoney,
  orderItemName,
  orderItemVariant,
  returnFailureText,
  returnFormToPayload,
  returnableOf,
  returnsApi,
  uploadProblem,
  validateReturnForm,
  type OrderDetail,
  type RefundPreferenceMethod,
  type ReturnFormErrors,
  type ReturnFormState,
  type ReturnReason,
  type ReturnRequest,
} from "@/lib/api";

export type ReturnActor = "customer" | { orderNumber: string; phone: string };

const field =
  "w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-emerald-500 disabled:opacity-50";

const ERROR_TEXT: Record<string, { en: string; bn: string }> = {
  "Choose at least one item to return.": { en: "Choose at least one item to return.", bn: "অন্তত একটি পণ্য বেছে নিন।" },
  "Pick a reason for every item.": { en: "Pick a reason for every item.", bn: "প্রতিটি পণ্যের কারণ বেছে নিন।" },
  "Enter the bank account number.": { en: "Enter the bank account number.", bn: "ব্যাংক অ্যাকাউন্ট নম্বর দিন।" },
  "Enter the account holder name.": { en: "Enter the account holder name.", bn: "অ্যাকাউন্টধারীর নাম দিন।" },
  "Enter the bank name.": { en: "Enter the bank name.", bn: "ব্যাংকের নাম দিন।" },
  "Enter a valid Bangladeshi mobile number.": { en: "Enter a valid Bangladeshi mobile number.", bn: "সঠিক মোবাইল নম্বর দিন (যেমন 017XXXXXXXX)।" },
};

const t = (message: string | undefined, bn: boolean) => (message ? (ERROR_TEXT[message]?.[bn ? "bn" : "en"] ?? message) : undefined);

/** Reasons change rarely: read once per page load. */
let reasonsCache: ReturnReason[] | null = null;

/**
 * "Return items": pick lines and quantities (capped by `returnable_quantity`), a reason per line, photos (signed-in only) and where the
 * refund should go. The server computes the refund; the estimate shown at the end is its `refund_total`, never a sum made here.
 */
export function ReturnRequestDialog({ order, actor, onClose, onDone }: { order: OrderDetail; actor: ReturnActor; onClose: () => void; onDone: () => void }) {
  const { language } = useLocale();
  const bn = language === "bn";
  const guest = actor !== "customer";
  const lines = order.items.filter((i) => returnableOf(i) > 0);

  const [reasons, setReasons] = useState<ReturnReason[]>(reasonsCache ?? []);
  const [form, setForm] = useState<ReturnFormState>(() => emptyReturnForm());
  const [errors, setErrors] = useState<ReturnFormErrors>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<ReturnRequest | null>(null);
  const keys = useRef(createAttemptKeys());

  useEffect(() => {
    if (reasonsCache) return;
    returnsApi.reasons().then((r) => {
      reasonsCache = r;
      setReasons(r);
    }).catch(() => {});
  }, []);

  const setLine = (id: number, patch: Partial<ReturnFormState["lines"][number]>) =>
    setForm((f) => ({ ...f, lines: { ...f.lines, [id]: { ...(f.lines[id] ?? { quantity: "0", reason: "", note: "" }), ...patch } } }));

  const addPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setFailure(null);
    try {
      for (const file of Array.from(files)) {
        if (form.images.length >= MAX_RETURN_IMAGES) break;
        const problem = uploadProblem(file);
        if (problem) {
          setFailure(problem === "size" ? (bn ? "ছবি ৫ এমবির বেশি হতে পারবে না।" : "A photo can be at most 5 MB.") : bn ? "শুধু JPG, PNG বা WebP ছবি দিন।" : "Use a JPG, PNG or WebP photo.");
          continue;
        }
        const up = await customerUploads.upload(file, "return");
        setForm((f) => ({ ...f, images: [...f.images, up.path].slice(0, MAX_RETURN_IMAGES) }));
        setPreviews((p) => ({ ...p, [up.path]: up.url }));
      }
    } catch (e) {
      setFailure(returnFailureText(classifyReturnError(e), language));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const found = validateReturnForm(form, lines);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const payload = returnFormToPayload(form, lines, !guest);
    setBusy(true);
    setFailure(null);
    try {
      const key = keys.current.keyFor(payload);
      const result =
        actor === "customer"
          ? await returnsApi.create(order.id, payload, key)
          : await returnsApi.createAsGuest({ ...payload, order_number: actor.orderNumber, phone: actor.phone }, key);
      setCreated(result);
      onDone();
    } catch (err) {
      const f = classifyReturnError(err);
      setFailure(returnFailureText(f, language, (m) => formatMoney(m, language)));
      if (f.kind === "window_closed" || f.kind === "quantity_exceeded") onDone();
    } finally {
      setBusy(false);
    }
  };

  const methods: { code: RefundPreferenceMethod; label: string }[] = [
    { code: "bkash", label: "bKash" },
    { code: "nagad", label: "Nagad" },
    { code: "bank", label: bn ? "ব্যাংক ট্রান্সফার" : "Bank transfer" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-label="Return items">
      {created ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-6 space-y-4 text-center text-slate-900 dark:text-slate-100" data-testid="return-created">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <h3 className="font-bold text-sm">{bn ? "রিটার্নের অনুরোধ জমা হয়েছে" : "Return request sent"}</h3>
          <p className="text-xs font-mono font-bold">{created.return_number}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {bn ? "আনুমানিক রিফান্ড:" : "Estimated refund:"} <strong className="font-mono">{formatMoney(created.refund_total, language)}</strong>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {bn ? "আমাদের টিম অনুরোধটি দেখে অনুমোদন করবে। চূড়ান্ত পরিমাণ পণ্য ফেরত পাওয়ার পর নির্ধারিত হবে।" : "Our team will review it. The final amount is set when the items reach us."}
          </p>
          <div className="flex items-center justify-center gap-2">
            {!guest && (
              <Link href={`/account/returns/${created.id}`} className="text-xs font-bold px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition">
                {bn ? "রিটার্ন দেখুন" : "View return"}
              </Link>
            )}
            <button type="button" onClick={onClose} className="text-xs font-bold px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition">
              {bn ? "বন্ধ করুন" : "Close"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl p-6 space-y-5 text-slate-900 dark:text-slate-100 my-4" data-testid="return-form">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
                <Undo2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm">{bn ? "পণ্য রিটার্ন করুন" : "Return items"}</h3>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">#{order.order_number}</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">{bn ? "কোন পণ্য ফেরত দেবেন?" : "Which items are you returning?"}</legend>
            {lines.map((item) => {
              const cap = returnableOf(item);
              const line = form.lines[item.id];
              const qty = clampQuantity(line?.quantity ?? "0", cap);
              return (
                <div key={item.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2" data-testid={`return-line-${item.id}`}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold">{orderItemName(item, language)}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {orderItemVariant(item, language) ? `${orderItemVariant(item, language)} · ` : ""}
                        {bn ? `ফেরতযোগ্য: ${cap}টি` : `Can return up to ${cap}`}
                      </p>
                    </div>
                    <label className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-bold text-slate-500">{bn ? "পরিমাণ" : "Qty"}</span>
                      <select value={String(qty)} onChange={(e) => setLine(item.id, { quantity: e.target.value })} className={`${field} w-20`} data-testid={`return-qty-${item.id}`}>
                        {Array.from({ length: cap + 1 }, (_, n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {qty > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select value={line?.reason ?? ""} onChange={(e) => setLine(item.id, { reason: e.target.value })} className={field} aria-label={bn ? "কারণ" : "Reason"} data-testid={`return-reason-${item.id}`}>
                        <option value="">{bn ? "কারণ বেছে নিন" : "Choose a reason"}</option>
                        {reasons.map((r) => (
                          <option key={r.code} value={r.code}>{bn ? r.label_bn : r.label_en}</option>
                        ))}
                      </select>
                      <input value={line?.note ?? ""} onChange={(e) => setLine(item.id, { note: e.target.value })} maxLength={500} placeholder={bn ? "মন্তব্য (ঐচ্ছিক)" : "Note (optional)"} className={field} />
                    </div>
                  )}
                </div>
              );
            })}
            {errors.items && <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400">{t(errors.items, bn)}</p>}
            {errors.reason && <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400">{t(errors.reason, bn)}</p>}
          </fieldset>

          {!guest && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{bn ? "ছবি (ঐচ্ছিক, সর্বোচ্চ ৫টি)" : "Photos (optional, up to 5)"}</p>
              <div className="flex flex-wrap items-center gap-2">
                {form.images.map((path) => (
                  <div key={path} className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previews[path]} alt="" className="w-full h-full object-cover" />
                    <button type="button" onClick={() => setForm((f) => ({ ...f, images: f.images.filter((p) => p !== path) }))} aria-label="Remove photo" className="absolute top-0 right-0 bg-black/60 text-white p-0.5 rounded-bl">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {form.images.length < MAX_RETURN_IMAGES && (
                  <label className="w-16 h-16 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center cursor-pointer text-slate-400 hover:text-emerald-600">
                    <ImagePlus className="w-5 h-5" />
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={uploading} onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} data-testid="return-photos" />
                  </label>
                )}
                {uploading && <span className="text-[11px] text-slate-500">{bn ? "আপলোড হচ্ছে..." : "Uploading..."}</span>}
              </div>
            </div>
          )}
          {guest && <p className="text-[11px] text-slate-500 dark:text-slate-400">{bn ? "ছবি যোগ করতে সাইন ইন করুন।" : "Sign in to attach photos."}</p>}

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">{bn ? "টাকা কোথায় ফেরত পাবেন?" : "Where should we send your refund?"}</legend>
            <div className="flex flex-wrap gap-2">
              {methods.map((m) => (
                <label key={m.code} className={`text-xs font-bold px-3 py-2 rounded-xl border cursor-pointer transition ${form.method === m.code ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-slate-200 dark:border-slate-700"}`}>
                  <input type="radio" name="refund_method" value={m.code} checked={form.method === m.code} onChange={() => setForm((f) => ({ ...f, method: m.code }))} className="sr-only" />
                  {m.label}
                </label>
              ))}
            </div>
            <input
              value={form.accountNumber}
              onChange={(e) => setForm((f) => ({ ...f, accountNumber: e.target.value }))}
              placeholder={form.method === "bank" ? (bn ? "ব্যাংক অ্যাকাউন্ট নম্বর" : "Bank account number") : bn ? "মোবাইল নম্বর (017XXXXXXXX)" : "Mobile number (017XXXXXXXX)"}
              inputMode={form.method === "bank" ? "text" : "tel"}
              className={field}
              aria-label={bn ? "অ্যাকাউন্ট নম্বর" : "Account number"}
              data-testid="return-account"
            />
            {errors.account_number && <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400">{t(errors.account_number, bn)}</p>}
            {form.method === "bank" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <input value={form.accountName} onChange={(e) => setForm((f) => ({ ...f, accountName: e.target.value }))} placeholder={bn ? "অ্যাকাউন্টধারীর নাম" : "Account holder name"} className={field} />
                  {errors.account_name && <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{t(errors.account_name, bn)}</p>}
                </div>
                <div>
                  <input value={form.bankName} onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))} placeholder={bn ? "ব্যাংকের নাম" : "Bank name"} className={field} />
                  {errors.bank_name && <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{t(errors.bank_name, bn)}</p>}
                </div>
              </div>
            )}
          </fieldset>

          {failure && (
            <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl px-3 py-2" data-testid="return-error">
              {failure}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="text-xs font-bold px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition">
              {bn ? "ফিরে যান" : "Cancel"}
            </button>
            <button type="submit" disabled={busy || uploading} className="text-xs font-bold px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition" data-testid="return-submit">
              {busy ? (bn ? "জমা হচ্ছে..." : "Sending...") : bn ? "রিটার্নের অনুরোধ করুন" : "Request return"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
