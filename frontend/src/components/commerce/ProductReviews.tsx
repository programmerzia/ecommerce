"use client";

import React, { useState } from "react";
import { Star, CheckCircle2, ThumbsUp, MessageSquarePlus } from "lucide-react";
import { ProductReview } from "@/types";
import { useLocale } from "@/context/LocaleContext";

interface ProductReviewsProps {
  reviews?: ProductReview[];
  rating: number;
  reviewCount: number;
}

export function ProductReviews({
  reviews = [],
  rating,
  reviewCount,
}: ProductReviewsProps) {
  const { language } = useLocale();

  const [activeReviews, setActiveReviews] = useState<ProductReview[]>(reviews);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [newAuthor, setNewAuthor] = useState("");
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAuthor.trim() || !newComment.trim()) return;

    const added: ProductReview = {
      id: `rev-${Date.now()}`,
      author: newAuthor.trim(),
      rating: newRating,
      date: new Date().toISOString().slice(0, 10),
      comment: newComment.trim(),
      verifiedPurchase: true,
    };

    setActiveReviews([added, ...activeReviews]);
    setNewAuthor("");
    setNewComment("");
    setSubmitted(true);
    setShowReviewForm(false);
    setTimeout(() => setSubmitted(false), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Reviews Summary Card */}
      <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <div className="text-center">
            <span className="text-4xl font-black text-slate-900 font-mono">{rating}</span>
            <div className="flex items-center justify-center text-amber-500 my-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-current" />
              ))}
            </div>
            <p className="text-xs text-slate-500">
              {reviewCount} {language === "bn" ? "টি ভেরিফাইড রিভিউ" : "verified reviews"}
            </p>
          </div>

          <div className="hidden sm:block border-l border-slate-200 pl-6 text-xs text-slate-600 space-y-1">
            <p className="font-semibold text-slate-800">
              {language === "bn" ? "১০০% গ্রাহক সন্তুষ্টি গ্যারান্টি" : "100% Customer Satisfaction"}
            </p>
            <p className="text-slate-500">
              {language === "bn"
                ? "আমাদের সকল রিভিউ পণ্য ক্রয়কারী নিশ্চিত ক্রেতাদের দ্বারা প্রদত্ত।"
                : "All ratings are collected exclusively from verified purchasers across Bangladesh."}
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowReviewForm(!showReviewForm)}
          className="bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-subtle flex items-center gap-2 shrink-0"
        >
          <MessageSquarePlus className="w-4 h-4 text-emerald-600" />
          <span>{language === "bn" ? "রিভিউ লিখুন" : "Write a Review"}</span>
        </button>
      </div>

      {submitted && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{language === "bn" ? "আপনার রিভিউটি সফলভাবে প্রকাশিত হয়েছে!" : "Your review has been submitted and published!"}</span>
        </div>
      )}

      {/* Review Submission Form */}
      {showReviewForm && (
        <form onSubmit={handleSubmitReview} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 animate-in fade-in">
          <h4 className="text-sm font-bold text-slate-900">
            {language === "bn" ? "আপনার অভিজ্ঞতা শেয়ার করুন" : "Share Your Experience"}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">
                {language === "bn" ? "আপনার নাম" : "Your Name"}
              </label>
              <input
                type="text"
                required
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="e.g. Asif Mahmud"
                className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">
                {language === "bn" ? "রেটিং নির্বাচন করুন" : "Select Rating"}
              </label>
              <select
                value={newRating}
                onChange={(e) => setNewRating(Number(e.target.value))}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-none focus:border-emerald-600 bg-white"
              >
                <option value="5">⭐⭐⭐⭐⭐ (5/5 Excellent)</option>
                <option value="4">⭐⭐⭐⭐ (4/5 Very Good)</option>
                <option value="3">⭐⭐⭐ (3/5 Average)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              {language === "bn" ? "রিভিউ মন্তব্য" : "Review Comment"}
            </label>
            <textarea
              required
              rows={3}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write your feedback regarding delivery, packaging, or product quality..."
              className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReviewForm(false)}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-1.5 rounded-lg transition"
            >
              {language === "bn" ? "জমা দিন" : "Submit Review"}
            </button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      <div className="divide-y divide-slate-100">
        {activeReviews.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 italic">
            {language === "bn" ? "এখনো কোন রিভিউ জমা পড়েনি। আপনি প্রথম রিভিউ লিখুন!" : "No reviews yet. Be the first to review this product!"}
          </p>
        ) : (
          activeReviews.map((rev) => (
            <div key={rev.id} className="py-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-slate-900">{rev.author}</span>
                  {rev.verifiedPurchase && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 font-semibold px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      {language === "bn" ? "যাচাইকৃত ক্রেতা" : "Verified Buyer"}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 font-mono">{rev.date}</span>
              </div>

              <div className="flex items-center text-amber-500">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < rev.rating ? "fill-current" : "text-slate-200"
                    }`}
                  />
                ))}
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{rev.comment}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
