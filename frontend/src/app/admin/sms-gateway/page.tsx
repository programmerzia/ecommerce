"use client";

import React, { useEffect, useState } from "react";
import { Save, Send } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import {
  ApiError,
  adminSms,
  driverHelp,
  driverLabel,
  firstFieldErrors,
  sentTodayText,
  serializeError,
  smsFormToPayload,
  smsToForm,
  validateSmsForm,
  type SerializedApiError,
  type SmsForm,
  type SmsSettings,
  type SmsTestResult,
} from "@/lib/api";
import { FieldError, FlashBar, NoPermission, PageHeading, cardClass, inputClass, labelClass, primaryButton, useFlash } from "@/components/admin/ui";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";

export default function AdminSmsGatewayPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const L = (en: string, b: string) => (bn ? b : en);
  const allowed = can("sms.configure");

  const [settings, setSettings] = useState<SmsSettings | null>(null);
  const [form, setForm] = useState<SmsForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<SerializedApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [flashMessage, flash] = useFlash();

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    adminSms
      .get()
      .then((s) => {
        if (cancelled) return;
        setSettings(s);
        setForm(smsToForm(s));
        setLoadError(null);
      })
      .catch((e) => !cancelled && setLoadError(serializeError(e)));
    return () => {
      cancelled = true;
    };
  }, [allowed, reloadKey]);

  if (!allowed) return <NoPermission what={L("configure the SMS gateway", "এসএমএস গেটওয়ে কনফিগার করার")} />;

  const set = <K extends keyof SmsForm>(key: K, value: SmsForm[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const problems = validateSmsForm(form);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setSaving(true);
    try {
      const saved = await adminSms.update(smsFormToPayload(form));
      setSettings(saved);
      setForm(smsToForm(saved));
      flash(L("SMS settings saved.", "এসএমএস সেটিংস সংরক্ষিত হয়েছে।"));
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        const fields = firstFieldErrors(err.errors);
        setErrors(fields);
        if (Object.keys(fields).length === 0) toast.error(err);
      } else toast.error(err);
    } finally {
      setSaving(false);
    }
  };

  const help = form ? driverHelp(form.driver) : null;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeading
        eyebrow={L("System", "সিস্টেম")}
        title={L("SMS gateway", "এসএমএস গেটওয়ে")}
        subtitle={L("The provider that sends order messages and sign-in codes. The API key is stored encrypted and is never shown again.", "যে প্রোভাইডার অর্ডার মেসেজ ও সাইন-ইন কোড পাঠায়। এপিআই কী এনক্রিপ্টেড থাকে, আবার দেখানো হয় না।")}
      />
      <FlashBar message={flashMessage} />

      {loadError ? (
        <ErrorState error={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : !settings || !form || !help ? (
        <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <StatCard label={{ en: "Provider", bn: "প্রোভাইডার" }} value={driverLabel(settings.driver)} />
            <StatCard label={{ en: "Sent today", bn: "আজ পাঠানো" }} value={sentTodayText(settings.sent_today, settings.daily_limit, language)} />
            <StatCard label={{ en: "Sending", bn: "পাঠানো" }} value={settings.sending_enabled ? L("On", "চালু") : L("Off", "বন্ধ")} />
          </div>

          <form onSubmit={save} className={`${cardClass} p-5 space-y-4 text-xs`} noValidate data-testid="sms-form">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass} htmlFor="sms-driver">{L("Provider", "প্রোভাইডার")}</label>
                <select id="sms-driver" value={form.driver} onChange={(e) => set("driver", e.target.value)} className={inputClass} data-testid="sms-driver">
                  {settings.drivers.map((d) => (
                    <option key={d} value={d}>{driverLabel(d)}</option>
                  ))}
                </select>
                <FieldError message={errors.driver} />
              </div>
              <div>
                <label className={labelClass} htmlFor="sms-sender">{L("Sender ID", "সেন্ডার আইডি")}</label>
                <input id="sms-sender" value={form.sender_id} maxLength={30} onChange={(e) => set("sender_id", e.target.value)} className={inputClass} data-testid="sms-sender" />
                <FieldError message={errors.sender_id} />
              </div>
            </div>

            <p className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-slate-600 dark:text-slate-400" data-testid="sms-help">
              {bn ? help.bn : help.en}
            </p>

            {help.baseUrl !== "hidden" && (
              <div>
                <label className={labelClass} htmlFor="sms-base-url">
                  {L("Base URL", "বেস ইউআরএল")} {help.baseUrl === "required" ? <span className="text-rose-500">*</span> : <span className="font-normal text-slate-400">({L("optional", "ঐচ্ছিক")})</span>}
                </label>
                <input id="sms-base-url" type="url" inputMode="url" placeholder="https://" value={form.base_url} onChange={(e) => set("base_url", e.target.value)} className={`${inputClass} font-mono`} data-testid="sms-base-url" />
                <FieldError message={errors.base_url} />
              </div>
            )}

            {help.sid && (
              <div>
                <label className={labelClass} htmlFor="sms-sid">SID</label>
                <input id="sms-sid" value={form.sid} maxLength={60} onChange={(e) => set("sid", e.target.value)} className={`${inputClass} font-mono`} data-testid="sms-sid" />
                <FieldError message={errors.sid} />
              </div>
            )}

            {help.token && (
              <div>
                <label className={labelClass} htmlFor="sms-token">{L("API key", "এপিআই কী")}</label>
                <input
                  id="sms-token"
                  type="password"
                  autoComplete="new-password"
                  value={form.api_token}
                  disabled={form.clear_token}
                  onChange={(e) => set("api_token", e.target.value)}
                  placeholder={settings.has_token ? L("A key is saved. Leave blank to keep it.", "একটি কী সংরক্ষিত আছে। রাখতে ফাঁকা রাখুন।") : L("Paste the key", "কী পেস্ট করুন")}
                  className={`${inputClass} font-mono`}
                  data-testid="sms-token"
                />
                {settings.has_token && (
                  <label className="inline-flex items-center gap-2 mt-2 text-slate-600 dark:text-slate-400">
                    <input type="checkbox" checked={form.clear_token} onChange={(e) => { set("clear_token", e.target.checked); if (e.target.checked) set("api_token", ""); }} className="accent-rose-600" data-testid="sms-clear-token" />
                    {L("Remove the saved key", "সংরক্ষিত কী মুছে দিন")}
                  </label>
                )}
                <FieldError message={errors.api_token} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div>
                <label className={labelClass} htmlFor="sms-limit">{L("Daily limit", "দৈনিক সীমা")}</label>
                <input id="sms-limit" inputMode="numeric" value={form.daily_limit} onChange={(e) => set("daily_limit", e.target.value)} className={`${inputClass} font-mono`} data-testid="sms-limit" />
                <p className="text-[11px] text-slate-400 mt-1">
                  {L("0 means no limit. At the limit order messages fail; sign-in codes still send.", "০ মানে সীমা নেই। সীমায় পৌঁছালে অর্ডার মেসেজ যায় না, সাইন-ইন কোড যায়।")} {sentTodayText(settings.sent_today, settings.daily_limit, language)}.
                </p>
                <FieldError message={errors.daily_limit} />
              </div>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
                <input type="checkbox" role="switch" checked={form.sending_enabled} onChange={(e) => set("sending_enabled", e.target.checked)} className="mt-0.5 accent-emerald-600 w-4 h-4" data-testid="sms-enabled" />
                <span>
                  <span className="block font-bold text-slate-800 dark:text-slate-200">{L("Sending enabled", "মেসেজ পাঠানো চালু")}</span>
                  <span className="block text-slate-500 dark:text-slate-400">{L("The master switch. Off blocks every message, sign-in codes included.", "মাস্টার সুইচ। বন্ধ থাকলে সব মেসেজ আটকে যায়, সাইন-ইন কোডও।")}</span>
                </span>
              </label>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className={primaryButton} data-testid="sms-save">
                <Save className="w-4 h-4" /> {saving ? L("Saving...", "সংরক্ষণ হচ্ছে...") : L("Save settings", "সংরক্ষণ করুন")}
              </button>
            </div>
          </form>

          <TestPanel L={L} />
        </>
      )}
    </div>
  );
}

function TestPanel({ L }: { L: (en: string, bn: string) => string }) {
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [result, setResult] = useState<SmsTestResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(undefined);
    setFailure(null);
    setResult(null);
    if (!phone.trim()) return setPhoneError(L("Enter a phone number.", "একটি ফোন নম্বর দিন।"));
    setBusy(true);
    try {
      setResult(await adminSms.test(phone.trim(), message));
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setPhoneError(firstFieldErrors(err.errors).phone ?? err.message);
      else setFailure(err instanceof Error ? err.message : L("The test could not be sent.", "টেস্ট পাঠানো যায়নি।"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className={`${cardClass} p-5 space-y-3 text-xs`} noValidate data-testid="sms-test">
      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">{L("Send a test SMS", "টেস্ট এসএমএস পাঠান")}</h2>
      <p className="text-slate-500 dark:text-slate-400">{L("Uses the saved settings (save first if you changed them). It ignores the master switch and the daily limit.", "সংরক্ষিত সেটিংস ব্যবহার করে (বদলালে আগে সংরক্ষণ করুন)। মাস্টার সুইচ ও দৈনিক সীমা মানে না।")}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelClass} htmlFor="sms-test-phone">{L("Phone", "ফোন")}</label>
          <input id="sms-test-phone" inputMode="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputClass} font-mono`} data-testid="sms-test-phone" />
          <FieldError message={phoneError} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="sms-test-message">{L("Message (optional)", "মেসেজ (ঐচ্ছিক)")}</label>
          <input id="sms-test-message" maxLength={320} value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} data-testid="sms-test-message" />
        </div>
      </div>
      <button type="submit" disabled={busy} className={primaryButton} data-testid="sms-test-send">
        <Send className="w-4 h-4" /> {busy ? L("Sending...", "পাঠানো হচ্ছে...") : L("Send test", "টেস্ট পাঠান")}
      </button>
      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1" role="status" data-testid="sms-test-result">
          <p className="flex items-center gap-2 font-bold">
            {L("Result", "ফলাফল")}: <StatusBadge status={result.status} />
          </p>
          {result.provider_ref && <p>{L("Provider reference", "প্রোভাইডার রেফারেন্স")}: <span className="font-mono">{result.provider_ref}</span></p>}
          {result.error && <p className="text-rose-600 dark:text-rose-400">{L("Error", "ত্রুটি")}: {result.error}</p>}
        </div>
      )}
      {failure && <p className="text-rose-600 dark:text-rose-400" role="alert">{failure}</p>}
    </form>
  );
}
