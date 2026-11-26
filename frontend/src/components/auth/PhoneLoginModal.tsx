"use client";

import React, { useEffect } from "react";
import { X, Smartphone, ShieldCheck, ArrowRight, RotateCcw, CheckCircle2, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useOtpLogin, normalizePhone } from "./useOtpLogin";
import { toBengaliNumber } from "@/lib/formatters";
import { OTP_LENGTH } from "./otp-errors";

const SHOW_DEMO_HINTS = process.env.NODE_ENV !== "production";

export function PhoneLoginModal() {
  const { isLoginModalOpen, closeLoginModal } = useAuth();
  const {
    language, step, phone, setPhone, otp, error, setError, countdown, busy, otpRefs, fillOtp,
    reset, setStep, handleSendOtp, handleResend, handleOtpChange, handleOtpKeyDown, handleVerifyOtp,
  } = useOtpLogin();

  useEffect(() => {
    if (!isLoginModalOpen) reset();
  }, [isLoginModalOpen, reset]);

  useEffect(() => {
    if (step !== "success") return;
    const timer = setTimeout(() => {
      closeLoginModal();
    }, 1000);
    return () => clearTimeout(timer);
  }, [step, closeLoginModal]);

  if (!isLoginModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Top Accent Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-900 p-5 text-white flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-xl shadow-sm">
              V
            </div>
            <div>
              <h3 className="font-extrabold text-base leading-tight">
                {language === "bn" ? "মোবাইল নম্বর দিয়ে লগইন" : "Sign In with Phone"}
              </h3>
              <p className="text-[11px] text-emerald-300 font-medium mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {language === "bn" ? "কোন পাসওয়ার্ডের প্রয়োজন নেই" : "Instant SMS OTP • No Password Required"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeLoginModal}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
            aria-label="Close login modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {step === "phone" && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  {language === "bn" ? "বাংলাদেশি মোবাইল নম্বর দিন *" : "Enter Your Mobile Number *"}
                </label>
                <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 focus-within:border-emerald-600 dark:focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 overflow-hidden transition">
                  <div className="flex items-center gap-1.5 px-3 py-3 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
                    <span>🇧🇩</span>
                    <span>+88</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setError("");
                    }}
                    placeholder="01712345678"
                    autoFocus
                    className="flex-1 bg-transparent px-3.5 py-3 text-sm font-mono font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
                  />
                </div>
                {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold mt-1.5">{error}</p>}
              </div>

              {/* Quick Demo Number Pill */}
              <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-2 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                  {language === "bn" ? "দ্রুত ডেমো নম্বর:" : "Quick Demo Number:"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPhone("01712345678");
                    setError("");
                  }}
                  className="font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  01712345678
                </button>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="disabled:opacity-60 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.98]"
              >
                <span>{language === "bn" ? "ওটিপি পাঠান" : "Send Verification OTP"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 leading-relaxed">
                {language === "bn"
                  ? "চালিয়ে যাওয়ার মাধ্যমে আপনি আমাদের শর্তাবলী ও গোপনীয়তা নীতিতে সম্মত হচ্ছেন।"
                  : "By continuing, you agree to Vivacom Commerce's Terms of Service & Privacy Policy."}
              </p>
            </form>
          )}

          {step === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="text-center space-y-1">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-2">
                  <Smartphone className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === "bn" ? `${toBengaliNumber(OTP_LENGTH)} সংখ্যার ওটিপি পাঠানো হয়েছে:` : `Enter the ${OTP_LENGTH}-digit code sent to`}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <span className="font-mono font-black text-sm text-slate-900 dark:text-white">
                    +88 {normalizePhone(phone)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep("phone")}
                    className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    {language === "bn" ? "পরিবর্তন" : "Change"}
                  </button>
                </div>
              </div>

              {/* 4-Box OTP Input */}
              <div className="flex items-center justify-center gap-2 sm:gap-3 pt-1">
                {otp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    className="w-10 sm:w-12 h-13 py-3 text-center text-lg font-mono font-black rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition"
                  />
                ))}
              </div>

              {error && (
                <p className="text-xs text-center text-rose-600 dark:text-rose-400 font-semibold">{error}</p>
              )}

              {/* Demo OTP Helper: local development only (OTP_FIXED_CODE) */}
              {SHOW_DEMO_HINTS && (
              <div className="flex items-center justify-between bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 rounded-xl px-3 py-2 text-[11px]">
                <span className="text-emerald-800 dark:text-emerald-300 font-medium">
                  {language === "bn" ? "ডেমো ওটিপি কোড:" : "Demo OTP Code:"} <strong className="font-mono">123456</strong>
                </span>
                <button
                  type="button"
                  onClick={() => fillOtp("123456")}
                  className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {language === "bn" ? "অটো-ফিল করুন" : "Auto-fill"}
                </button>
              </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="disabled:opacity-60 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.98]"
              >
                <span>{language === "bn" ? "যাচাই ও লগইন করুন" : "Verify & Sign In"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center text-xs text-slate-500 dark:text-slate-400">
                {countdown > 0 ? (
                  <span>
                    {language === "bn"
                      ? `${countdown} সেকেন্ড পর আবার পাঠাতে পারবেন`
                      : `Resend OTP in ${countdown}s`}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={busy}
                    className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{language === "bn" ? "পুনরায় ওটিপি পাঠান" : "Resend OTP"}</span>
                  </button>
                )}
              </div>
            </form>
          )}

          {step === "success" && (
            <div className="py-6 text-center space-y-2.5">
              <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto animate-in zoom-in-75">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white">
                {language === "bn" ? "লগইন সফল হয়েছে!" : "Verified & Signed In!"}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === "bn" ? "আপনার অ্যাকাউন্টে স্বাগতম।" : "Welcome back to Vivacom Commerce."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
