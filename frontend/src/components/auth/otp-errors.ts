import { ApiError } from "@/lib/api";
import type { Language } from "@/types";

/** Length of the OTP the API issues (config platform.otp.length). */
export const OTP_LENGTH = 6;

function waitText(seconds: number, language: Language): string {
  if (seconds >= 120) {
    const minutes = Math.ceil(seconds / 60);
    return language === "bn" ? `${minutes} মিনিট` : `${minutes} minutes`;
  }
  return language === "bn" ? `${seconds} সেকেন্ড` : `${seconds} seconds`;
}

/** Turns an API failure from the sign-in calls into the text shown under the input. Branches on `code`, never on `message`. */
export function describeAuthError(error: unknown, language: Language): string {
  if (!(error instanceof ApiError)) {
    return language === "bn" ? "কিছু ভুল হয়েছে। আবার চেষ্টা করুন।" : "Something went wrong. Please try again.";
  }

  switch (error.code) {
    case "OTP_INVALID":
      return language === "bn"
        ? "ওটিপি ভুল বা মেয়াদ শেষ। নতুন কোড নিন।"
        : "That code is wrong or has expired. Request a new one.";
    case "OTP_RATE_LIMITED": {
      const retry = Number(error.errors?.retry_after);
      if (!Number.isFinite(retry) || retry <= 0) return error.message;
      return language === "bn"
        ? `অনেকবার কোড চাওয়া হয়েছে। ${waitText(retry, language)} পর আবার চেষ্টা করুন।`
        : `Too many codes requested. Try again in ${waitText(retry, language)}.`;
    }
    case "VALIDATION_FAILED":
      return error.fieldError("phone") ?? error.fieldError("code") ?? error.message;
    default:
      return error.message;
  }
}
