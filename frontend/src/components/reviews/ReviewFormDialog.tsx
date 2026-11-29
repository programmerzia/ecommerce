"use client";

/** Write or edit a review: stars, optional title, text, up to 5 photos. Used by the product page, /account/reviews and the order page. */

import React, { useState } from "react";
import { ApiError, MAX_REVIEW_IMAGES, REVIEW_BODY_MAX, classifyReviewError, emptyReviewForm, reviewFailureText, reviewFormToPayload, reviewToForm, reviewsApi, type MyReview, type ReviewForm } from "@/lib/api";
import { Modal, FieldError, inputClass, primaryButton, ghostButton } from "@/components/admin/ui";
import { PhotoPicker } from "@/components/common/PhotoPicker";
import { StarInput } from "@/components/common/StarRating";
import { useLocale } from "@/context/LocaleContext";

export function ReviewFormDialog({
  productName,
  variantLabel,
  orderItemId,
  existing,
  onSaved,
  onClose,
  onFailure,
}: {
  productName: string;
  variantLabel?: string;
  /** Required to create a review. */
  orderItemId?: number;
  /** Set to edit this review instead. */
  existing?: MyReview;
  onSaved: (review: MyReview) => void;
  onClose: () => void;
  /** Called with a failure the dialog cannot fix (not eligible, already reviewed) so the page can refresh its lists. */
  onFailure?: (kind: "not_eligible" | "already_exists") => void;
}) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [form, setForm] = useState<ReviewForm>(existing ? reviewToForm(existing) : emptyReviewForm());
  // Editing keeps the saved photos unless the customer chooses to replace them.
  const [replacePhotos, setReplacePhotos] = useState(!existing || existing.images.length === 0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = reviewFormToPayload(form, language, replacePhotos);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    setFormError(null);
    setBusy(true);
    try {
      const saved = existing ? await reviewsApi.update(existing.id, result.payload) : await reviewsApi.create(orderItemId as number, result.payload);
      onSaved(saved);
    } catch (err) {
      const kind = classifyReviewError(err);
      const known = reviewFailureText(kind, language);
      if (known) {
        setFormError(known);
        if (kind === "not_eligible" || kind === "already_exists") onFailure?.(kind);
      } else if (err instanceof ApiError && kind === "validation") {
        const fields: Record<string, string> = {};
        for (const f of ["rating", "title", "body", "images", "image_ids"]) {
          const msg = err.fieldError(f);
          if (msg) fields[f === "image_ids" ? "images" : f] = msg;
        }
        setErrors(fields);
        if (Object.keys(fields).length === 0) setFormError(err.message);
      } else {
        setFormError(err instanceof ApiError ? err.message : bn ? "সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" : "Could not save. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={existing ? (bn ? "রিভিউ সম্পাদনা" : "Edit your review") : bn ? "রিভিউ লিখুন" : "Write a review"} subtitle={[productName, variantLabel].filter(Boolean).join(" · ")} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs" data-testid="review-form">
        <div>
          <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">{bn ? "আপনার রেটিং" : "Your rating"} *</span>
          <StarInput value={form.rating} onChange={(rating) => setForm((f) => ({ ...f, rating }))} label={bn ? "রেটিং" : "Rating"} />
          <FieldError message={errors.rating} />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="review-title">
            {bn ? "শিরোনাম (ঐচ্ছিক)" : "Title (optional)"}
          </label>
          <input id="review-title" value={form.title} maxLength={150} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={inputClass} />
          <FieldError message={errors.title} />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="review-body">
            {bn ? "আপনার অভিজ্ঞতা" : "Your review"} *
          </label>
          <textarea
            id="review-body"
            rows={4}
            value={form.body}
            maxLength={REVIEW_BODY_MAX}
            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            placeholder={bn ? "পণ্যের মান, প্যাকেজিং বা ডেলিভারি সম্পর্কে লিখুন..." : "Tell others about quality, packaging or delivery..."}
            className={inputClass}
          />
          <FieldError message={errors.body} />
        </div>

        {replacePhotos ? (
          <div>
            <PhotoPicker purpose="review" value={form.images} onChange={(images) => setForm((f) => ({ ...f, images }))} max={MAX_REVIEW_IMAGES} label={bn ? "ছবি (ঐচ্ছিক)" : "Photos (optional)"} disabled={busy} />
            <FieldError message={errors.images} />
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              {existing?.images.map((img) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={img.url} src={img.thumbnail_url ?? img.url} alt="" className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700" />
              ))}
            </div>
            <button type="button" onClick={() => setReplacePhotos(true)} className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline">
              {bn ? "ছবি বদলান" : "Change photos"}
            </button>
          </div>
        )}

        {existing && <p className="text-[11px] text-slate-500 dark:text-slate-400">{bn ? "সম্পাদনার পর রিভিউটি আবার অনুমোদনের জন্য যেতে পারে।" : "After an edit the review may need approval again."}</p>}
        {formError && (
          <p className="text-rose-600 dark:text-rose-400 font-semibold" role="alert" data-testid="review-form-error">
            {formError}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>
            {bn ? "বাতিল" : "Cancel"}
          </button>
          <button type="submit" disabled={busy} className={primaryButton} data-testid="review-submit">
            {busy ? (bn ? "জমা হচ্ছে..." : "Saving...") : existing ? (bn ? "সংরক্ষণ" : "Save changes") : bn ? "রিভিউ জমা দিন" : "Submit review"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
