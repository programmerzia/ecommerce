"use client";

/**
 * The reviews tab of the product page, on `GET /products/{slug}/reviews` (ENG-01): summary and rating bars from `meta`,
 * sort, rating filter, "load more", photos in a lightbox, verified-purchase badge and the seller's reply.
 * There is no free-text form here: "Write a review" appears only when the signed-in customer has a delivered, unreviewed
 * line of this product (`GET /reviews/eligible`); everyone else is told that reviews come from verified buyers.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, MessageSquarePlus, Store } from "lucide-react";
import { Stars } from "@/components/common/StarRating";
import { Lightbox } from "@/components/common/Lightbox";
import { ReviewFormDialog } from "@/components/reviews/ReviewFormDialog";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate, toBengaliNumber } from "@/lib/formatters";
import {
  eligibleForProduct,
  ratingBars,
  replyText,
  reviewProductName,
  reviewVariantLabel,
  reviewsApi,
  serializeError,
  type EligibleItem,
  type MyReview,
  type PublicReview,
  type ReviewSort,
  type ReviewSummary,
  type SerializedApiError,
} from "@/lib/api";

const PER_PAGE = 10;

interface ProductReviewsProps {
  slug: string;
  productId?: number;
  /** The product's stored summary, shown until the reviews have loaded. */
  rating: number;
  reviewCount: number;
}

export function ProductReviews({ slug, productId, rating, reviewCount }: ProductReviewsProps) {
  const { language } = useLocale();
  const { user } = useAuth();
  const bn = language === "bn";
  const num = (n: number | string) => (bn ? toBengaliNumber(n) : String(n));

  const [sort, setSort] = useState<ReviewSort>("newest");
  const [star, setStar] = useState<number | null>(null);
  const [items, setItems] = useState<PublicReview[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [box, setBox] = useState<{ images: { url: string }[]; index: number } | null>(null);

  // First page of the current sort and filter; later pages are appended by "load more".
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    reviewsApi
      .forProduct(slug, { sort, rating: star, perPage: PER_PAGE }, controller.signal)
      .then((r) => {
        setItems(r.items);
        setSummary(r.summary);
        setPage(1);
        setLastPage(r.meta.last_page);
        setError(null);
      })
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [slug, sort, star, reloadKey]);

  const loadMore = async () => {
    setLoading(true);
    try {
      const r = await reviewsApi.forProduct(slug, { sort, rating: star, page: page + 1, perPage: PER_PAGE });
      setItems((prev) => [...prev, ...r.items.filter((x) => !prev.some((p) => p.id === x.id))]);
      setPage(page + 1);
      setLastPage(r.meta.last_page);
    } catch (e) {
      setError(serializeError(e));
    } finally {
      setLoading(false);
    }
  };

  // The customer's own delivered lines of this product, if any.
  const [eligible, setEligible] = useState<EligibleItem[]>([]);
  useEffect(() => {
    if (!user) {
      setEligible([]);
      return;
    }
    let cancelled = false;
    reviewsApi
      .eligible()
      .then((list) => !cancelled && setEligible(eligibleForProduct(list, { slug, id: productId })))
      .catch(() => {
        // no "write a review" button when eligibility cannot be read
      });
    return () => {
      cancelled = true;
    };
  }, [user, slug, productId]);

  const [writing, setWriting] = useState<EligibleItem | null>(null);
  const [thanks, setThanks] = useState<MyReview | null>(null);
  const saved = useCallback(
    (review: MyReview) => {
      setEligible((list) => list.filter((i) => i.order_item_id !== review.order_item_id));
      setWriting(null);
      setThanks(review);
      setReloadKey((k) => k + 1);
    },
    [],
  );

  const bars = useMemo(() => ratingBars(summary?.breakdown), [summary]);
  const average = summary ? summary.average : rating;
  const count = summary ? summary.rating_count : reviewCount;

  return (
    <div className="space-y-6" data-testid="product-reviews">
      <div className="bg-slate-50 dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-[auto_1fr_auto] items-center gap-6">
        <div className="text-center">
          <span className="text-4xl font-black text-slate-900 dark:text-white font-mono" data-testid="reviews-average">{count > 0 ? num(average.toFixed(1)) : "-"}</span>
          <div className="my-1 flex justify-center">
            <Stars value={average} size="w-4 h-4" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? `${num(count)}টি রিভিউ` : `${count} ${count === 1 ? "review" : "reviews"}`}</p>
        </div>

        <ul className="space-y-1.5 w-full max-w-md" aria-label={bn ? "রেটিং বিন্যাস" : "Rating breakdown"}>
          {bars.map((b) => (
            <li key={b.stars}>
              <button
                type="button"
                onClick={() => setStar(star === b.stars ? null : b.stars)}
                disabled={b.count === 0 && star !== b.stars}
                aria-pressed={star === b.stars}
                className={`w-full flex items-center gap-2 text-[11px] rounded-md px-1 py-0.5 ${star === b.stars ? "bg-emerald-100 dark:bg-emerald-950/50" : "hover:bg-slate-100 dark:hover:bg-slate-800"} disabled:opacity-50`}
                data-testid={`bar-${b.stars}`}
              >
                <span className="w-7 text-left font-bold text-slate-700 dark:text-slate-300">{num(b.stars)} ★</span>
                <span className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <span className="block h-full bg-amber-400" style={{ width: `${b.percent}%` }} />
                </span>
                <span className="w-9 text-right font-mono text-slate-500 dark:text-slate-400">{num(b.count)}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="space-y-2 md:max-w-[14rem]">
          {eligible.length > 0 ? (
            <button
              type="button"
              onClick={() => setWriting(eligible[0])}
              className="bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600 font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-subtle flex items-center gap-2"
              data-testid="write-review"
            >
              <MessageSquarePlus className="w-4 h-4 text-emerald-600" />
              <span>{bn ? "রিভিউ লিখুন" : "Write a review"}</span>
            </button>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed" data-testid="verified-only-note">
              {bn ? "রিভিউ শুধু যাচাইকৃত ক্রেতারা দিতে পারেন, যাঁদের অর্ডার ডেলিভারি হয়েছে।" : "Reviews come from verified buyers whose order has been delivered."}
            </p>
          )}
        </div>
      </div>

      {thanks && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 p-3 rounded-xl text-xs font-semibold flex items-center gap-2" role="status">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            {thanks.status === "approved"
              ? bn ? "ধন্যবাদ! আপনার রিভিউ প্রকাশিত হয়েছে।" : "Thank you! Your review is published."
              : bn ? "ধন্যবাদ! আমাদের অনুমোদনের পর আপনার রিভিউ দেখা যাবে।" : "Thank you! Your review will appear once we approve it."}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="review-sort" className="font-semibold text-slate-600 dark:text-slate-400">
            {bn ? "সাজান" : "Sort by"}
          </label>
          <select id="review-sort" value={sort} onChange={(e) => setSort(e.target.value as ReviewSort)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
            <option value="newest">{bn ? "নতুন আগে" : "Newest"}</option>
            <option value="highest">{bn ? "সর্বোচ্চ রেটিং" : "Highest rating"}</option>
            <option value="lowest">{bn ? "সর্বনিম্ন রেটিং" : "Lowest rating"}</option>
          </select>
        </div>
        {star !== null && (
          <button type="button" onClick={() => setStar(null)} className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
            {bn ? `${num(star)} তারার ফিল্টার সরান` : `Showing ${star}-star reviews: clear`}
          </button>
        )}
      </div>

      {error ? (
        <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-3" role="alert">
          <span>{bn ? "রিভিউ লোড করা যায়নি।" : "Could not load the reviews."}</span>
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-bold underline">
            {bn ? "আবার চেষ্টা করুন" : "Try again"}
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800" aria-busy={loading}>
          {!loading && items.length === 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 italic">
              {star !== null ? (bn ? "এই রেটিংয়ে কোনো রিভিউ নেই।" : "No reviews with this rating.") : bn ? "এখনো কোনো রিভিউ নেই।" : "No reviews yet."}
            </p>
          )}
          {items.map((rev) => {
            const reply = replyText(rev.reply, language);
            return (
              <article key={rev.id} className="py-4 space-y-1.5" data-testid="review-item">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-xs text-slate-900 dark:text-white">{rev.reviewer}</span>
                    {rev.verified_purchase && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 font-semibold px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        {bn ? "যাচাইকৃত ক্রেতা" : "Verified purchase"}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{formatDate(rev.created_at, language)}</span>
                </div>
                <Stars value={rev.rating} />
                {rev.title && <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">{rev.title}</h4>}
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">{rev.body}</p>
                {rev.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {rev.images.map((img, i) => (
                      <button key={img.url} type="button" onClick={() => setBox({ images: rev.images, index: i })} className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 hover:border-emerald-500" aria-label={bn ? "ছবি বড় করুন" : "View photo"}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.thumbnail_url ?? img.url} alt="" className="w-full h-full object-cover" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
                {reply && (
                  <div className="mt-2 ml-3 pl-3 border-l-2 border-emerald-500 text-xs space-y-0.5" data-testid="seller-reply">
                    <p className="font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                      <Store className="w-3.5 h-3.5" /> {bn ? "বিক্রেতার উত্তর" : "Reply from the store"}
                    </p>
                    <p className="text-slate-600 dark:text-slate-400 whitespace-pre-line">{reply}</p>
                  </div>
                )}
              </article>
            );
          })}
          {loading && items.length === 0 && <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse my-3" />}
        </div>
      )}

      {page < lastPage && !error && (
        <div className="text-center">
          <button type="button" onClick={() => void loadMore()} disabled={loading} className="text-xs font-bold px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" data-testid="load-more-reviews">
            {loading ? (bn ? "লোড হচ্ছে..." : "Loading...") : bn ? "আরও রিভিউ দেখুন" : "Load more reviews"}
          </button>
        </div>
      )}

      {box && <Lightbox images={box.images} index={box.index} onIndex={(index) => setBox({ ...box, index })} onClose={() => setBox(null)} />}
      {writing && (
        <ReviewFormDialog
          productName={reviewProductName(writing.product, language)}
          variantLabel={reviewVariantLabel(writing, language)}
          orderItemId={writing.order_item_id}
          onSaved={saved}
          onClose={() => setWriting(null)}
          onFailure={() => setEligible((list) => list.filter((i) => i.order_item_id !== writing.order_item_id))}
        />
      )}
    </div>
  );
}
