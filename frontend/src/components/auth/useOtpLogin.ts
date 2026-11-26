"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { customerAuth } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { toBengaliNumber } from "@/lib/formatters";
import { describeAuthError, OTP_LENGTH } from "./otp-errors";

const emptyOtp = () => Array<string>(OTP_LENGTH).fill("");

export const normalizePhone = (raw: string) => raw.replace(/\D/g, "");

/** Phone + OTP sign-in state shared by the modal and the /login page. */
export function useOtpLogin() {
  const { completeLogin } = useAuth();
  const { language } = useLocale();

  const [step, setStep] = useState<"phone" | "otp" | "success">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState<string[]>(emptyOtp);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (step !== "otp" || countdown <= 0) return;
    const timer = setInterval(() => setCountdown((prev) => (prev > 0 ? prev - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [step, countdown]);

  const reset = useCallback(() => {
    setStep("phone");
    setError("");
    setOtp(emptyOtp());
    setBusy(false);
  }, []);

  const requestCode = async (): Promise<boolean> => {
    const cleaned = normalizePhone(phone);
    if (!/^01[3-9]\d{8}$/.test(cleaned)) {
      setError(
        language === "bn"
          ? "সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01712345678)"
          : "Enter a valid 11-digit BD mobile number (e.g. 01712345678)"
      );
      return false;
    }
    setError("");
    setBusy(true);
    try {
      const { expires_in } = await customerAuth.sendOtp(cleaned);
      setCountdown(expires_in);
      setOtp(emptyOtp());
      setStep("otp");
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
      return true;
    } catch (e) {
      setError(describeAuthError(e, language));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!busy) void requestCode();
  };

  const handleResend = () => {
    if (!busy) void requestCode();
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    setError("");
    if (digit && index < OTP_LENGTH - 1) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) otpRefs.current[index - 1]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const code = otp.join("");
    if (code.length < OTP_LENGTH) {
      setError(
        language === "bn" ? `${toBengaliNumber(OTP_LENGTH)} সংখ্যার ওটিপি কোডটি দিন` : `Please enter the ${OTP_LENGTH}-digit OTP code`
      );
      return;
    }
    setBusy(true);
    try {
      const { customer } = await customerAuth.verifyOtp(normalizePhone(phone), code);
      completeLogin(customer);
      setStep("success");
    } catch (err) {
      setError(describeAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  const fillOtp = (code: string) => {
    setOtp(Array.from({ length: OTP_LENGTH }, (_, i) => code[i] ?? ""));
    setError("");
  };

  return {
    fillOtp, language, step, setStep, phone, setPhone, otp, error, setError, countdown, busy, otpRefs,
    reset, handleSendOtp, handleResend, handleOtpChange, handleOtpKeyDown, handleVerifyOtp,
  };
}
