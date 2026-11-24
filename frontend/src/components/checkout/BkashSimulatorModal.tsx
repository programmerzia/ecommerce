"use client";

import React, { useState } from "react";
import { X, ShieldCheck, CheckCircle2, ArrowRight, Loader2 } from "lucide-react";
import { formatPrice } from "@/lib/formatters";
import { useLocale } from "@/context/LocaleContext";

interface BkashSimulatorModalProps {
  isOpen: boolean;
  amount: number;
  onSuccess: (trxId: string) => void;
  onClose: () => void;
}

export function BkashSimulatorModal({
  isOpen,
  amount,
  onSuccess,
  onClose,
}: BkashSimulatorModalProps) {
  const { language } = useLocale();

  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Number, 2: OTP, 3: PIN
  const [walletNumber, setWalletNumber] = useState("01712345678");
  const [otp, setOtp] = useState("123456");
  const [pin, setPin] = useState("1234");
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      setIsProcessing(true);
      setTimeout(() => {
        setIsProcessing(false);
        const randomTrx = `BK${Date.now().toString().slice(-6)}${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
        onSuccess(randomTrx);
      }, 1500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
      {/* Backdrop */}
      <div onClick={onClose} className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-150 transition-colors">
        {/* bKash Pink Header */}
        <div className="bg-[#E2136E] text-white p-5 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-black/10 transition text-white"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="inline-block bg-white text-[#E2136E] font-black text-xl px-3 py-1 rounded-md tracking-tighter mb-2 shadow-sm">
            bKash
          </div>
          <h3 className="font-bold text-sm">Vivacom Technologies Ltd</h3>
          <p className="text-xs text-white/80 mt-0.5">Official Merchant Payment</p>
          <div className="mt-2 bg-black/15 py-1 px-3 rounded-full inline-block text-sm font-black font-mono">
            Amount: {formatPrice(amount, language)}
          </div>
        </div>

        {/* Step Content Form */}
        <form onSubmit={handleNextStep} className="p-6 space-y-4">
          {step === 1 && (
            <div className="space-y-3">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Your bKash Account Number
              </label>
              <input
                type="tel"
                required
                value={walletNumber}
                onChange={(e) => setWalletNumber(e.target.value)}
                placeholder="e.g. 017XXXXXXXX"
                className="w-full text-center text-base font-mono font-bold tracking-wider py-2.5 px-3 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:border-[#E2136E] outline-none"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                By clicking Confirm, you agree to the Terms & Conditions of bKash payment gateway.
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="text-center">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
                  Verification Code sent to <strong className="text-slate-900 dark:text-white">{walletNumber}</strong>
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                  (Sandbox Mock OTP: 123456)
                </span>
              </div>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit OTP"
                className="w-full text-center text-lg font-mono font-black tracking-widest py-2.5 px-3 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:border-[#E2136E] outline-none"
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="text-center">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Enter Your bKash PIN
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500">
                  (Sandbox Mock PIN: 1234)
                </span>
              </div>
              <input
                type="password"
                required
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full text-center text-xl font-mono tracking-widest py-2.5 px-3 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl focus:border-[#E2136E] outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isProcessing}
            className="w-full bg-[#E2136E] hover:bg-[#c90f61] text-white font-bold py-3 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-md disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying bKash Transaction...</span>
              </>
            ) : (
              <>
                <span>{step === 3 ? "Confirm Payment" : "Proceed"}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>256-Bit Encrypted bKash Payment Sandbox</span>
          </div>
        </form>
      </div>
    </div>
  );
}
