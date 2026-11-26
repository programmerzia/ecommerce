"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight, Mail, Lock } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { ThemeToggle } from "@/components/common/ThemeToggle";

function describeStaffLoginError(error: unknown, language: "en" | "bn"): string {
  if (!(error instanceof ApiError)) {
    return language === "bn" ? "কিছু ভুল হয়েছে। আবার চেষ্টা করুন।" : "Something went wrong. Please try again.";
  }
  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return language === "bn" ? "ইমেইল বা পাসওয়ার্ড সঠিক নয়।" : "The email or password is incorrect.";
    case "RATE_LIMITED": {
      const retry = Number(error.errors?.retry_after);
      if (!Number.isFinite(retry) || retry <= 0) return error.message;
      const minutes = Math.ceil(retry / 60);
      return language === "bn"
        ? `অনেকবার চেষ্টা করা হয়েছে। ${minutes} মিনিট পর আবার চেষ্টা করুন।`
        : `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
    }
    case "VALIDATION_FAILED":
      return error.fieldError("email") ?? error.fieldError("password") ?? error.message;
    default:
      return error.message;
  }
}

export default function AdminLoginPage() {
  const { staff, isLoading, login } = useStaff();
  const { language, toggleLanguage } = useLocale();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (staff && !isLoading) router.replace("/admin");
  }, [staff, isLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await login(email.trim(), password);
      router.replace("/admin");
    } catch (err) {
      setError(describeStaffLoginError(err, language));
      setBusy(false);
    }
  };

  const inputWrap =
    "flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 focus-within:border-emerald-600 dark:focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 overflow-hidden transition";
  const inputClass =
    "flex-1 bg-transparent px-3.5 py-3 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none";
  const iconWrap =
    "flex items-center px-3 py-3 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 shrink-0";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col text-slate-900 dark:text-slate-100 font-sans antialiased transition-colors duration-200">
      <div className="flex items-center justify-end gap-3 px-4 sm:px-8 py-3">
        <ThemeToggle />
        <button
          onClick={toggleLanguage}
          className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-2.5 py-1.5 rounded-xl text-xs font-bold transition"
        >
          {language === "en" ? "বাংলা" : "EN"}
        </button>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-card w-full max-w-md overflow-hidden">
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-900 p-6 text-white flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-xl shadow-sm">
              V
            </div>
            <div>
              <h1 className="font-extrabold text-lg leading-tight">
                {language === "bn" ? "ভিভাকম অ্যাডমিন" : "Vivacom Admin"}
              </h1>
              <p className="text-xs text-emerald-300 font-medium mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {language === "bn" ? "শুধুমাত্র অনুমোদিত স্টাফ" : "Authorised staff only"}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                {language === "bn" ? "ইমেইল *" : "Email *"}
              </label>
              <div className={inputWrap}>
                <div className={iconWrap}>
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  autoComplete="username"
                  autoFocus
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  placeholder="name@company.com"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                {language === "bn" ? "পাসওয়ার্ড *" : "Password *"}
              </label>
              <div className={inputWrap}>
                <div className={iconWrap}>
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  className={inputClass}
                />
              </div>
              {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold mt-1.5">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="disabled:opacity-60 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.98]"
            >
              <span>{language === "bn" ? "সাইন ইন" : "Sign In"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
