"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Pencil, Star, Trash2 } from "lucide-react";
import { AccountShell } from "@/components/account/AccountShell";
import { ErrorState } from "@/components/common/ErrorState";
import { Lightbox } from "@/components/common/Lightbox";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { Stars } from "@/components/common/StarRating";
import { useToast } from "@/components/common/ToastProvider";
import { ReviewFormDialog } from "@/components/reviews/ReviewFormDialog";
import { Tabs } from "@/components/admin/Tabs";
import { badgeClass, type BadgeTone } from "@/components/admin/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import {
  REVIEW_STATUS_LABEL,
  eligibleByOrderItem,
  replyText,
  reviewProductName,
  reviewVariantLabel,
  reviewsApi,
  serializeError,
  type EligibleItem,
  type MyReview,
  type ReviewStatus,
  type SerializedApiError,
} from "@/lib/api";

const STATUS_TONE: Record<ReviewStatus, BadgeTone> = { pending: "warning", approved: "success", rejected: "danger", hidden: "neutral" };

type Dialog = { mode: "create"; item: EligibleItem } | { mode: "edit"; review: MyReview } | null;

export default function AccountReviewsPage() {
  const { language } = useLocale();
  const { user } = useAuth();
  const toast = useToast();
  const bn = language === "bn";

  const [tab, setTab] = useState<"todo" | "mine">("todo");
  const [eligible, setEligible] = useState<EligibleItem[]>([]);
  const [mine, setMine] = useState<MyReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [deleting, setDeleting] = useState<MyReview | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [box, setBox] = useState<{ images: { url: string }[]; index: number } | null>(null);
  const [deepLinkDone, setDeepLinkDone] = useState(false);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setLoading(true);
    Promise.all([reviewsApi.eligible(controller.signal), reviewsApi.mine(controller.signal)])
      .then(([e, m]) => {
        setEligible(e);
        setMine(m);
        setError(null);
      })
      .catch((err) => !controller.signal.aborted && setError(serializeError(err)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [user, reloadKey]);

  // /account/reviews?item=ID (the "Review" button on an order line): open that line's form, or its review if one exists.
  useEffect(() => {
    if (loading || deepLinkDone || error) return;
    setDeepLinkDone(true);
    const id = Number(new URLSearchParams(window.location.search).get("item"));
    if (!Number.isInteger(id) || id <= 0) return;
    const line = eligibleByOrderItem(eligible, id);
    if (line) return setDialog({ mode: "create", item: line });
    const existing = mine.find((r) => r.order_item_id === id);
    if (existing) {
      setTab("mine");
      setNotice(bn ? "এই পণ্যের রিভিউ আপনি আগেই দিয়েছেন।" : "You have already reviewed this item.");
    } else {
      setNotice(bn ? "এই পণ্যটি এখনো রিভিউ দেওয়ার যোগ্য নয়। ডেলিভারির পর রিভিউ দেওয়া যায়।" : "This item cannot be reviewed yet. You can review it once it is delivered.");
    }
  }, [loading, deepLinkDone, error, eligible, mine, bn]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const saved = (review: MyReview) => {
    const created = dialog?.mode === "create";
    setDialog(null);
    setNotice(
      review.status === "approved"
        ? bn ? "ধন্যবাদ! আপনার রিভিউ প্রকাশিত হয়েছে।" : "Thank you! Your review is published."
        : bn ? "ধন্যবাদ! অনুমোদনের পর আপনার রিভিউ দেখা যাবে।" : "Thank you! Your review will appear once it is approved.",
    );
    if (created) setTab("mine");
    reload();
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await reviewsApi.remove(deleting.id);
      setMine((list) => list.filter((r) => r.id !== deleting.id));
      setDeleting(null);
      setNotice(bn ? "রিভিউ মুছে ফেলা হয়েছে। চাইলে আবার লিখতে পারেন।" : "Review deleted. You can write it again if you like.");
      reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountShell
      title={bn ? "আমার রিভিউ" : "My Reviews"}
      subtitle={bn ? "ডেলিভারি হওয়া পণ্যের রিভিউ লিখুন ও সম্পাদনা করুন।" : "Review what you have received, and edit what you wrote."}
      icon={<Star className="w-5 h-5 text-emerald-600" />}
      signInPrompt={bn ? "রিভিউ দেখতে সাইন ইন করুন" : "Sign in to see your reviews"}
    >
      <Tabs
        tabs={[
          { id: "todo", label: { en: "To review", bn: "রিভিউ বাকি" }, count: loading ? undefined : eligible.length },
          { id: "mine", label: { en: "My reviews", bn: "আমার রিভিউ" }, count: loading ? undefined : mine.length },
        ]}
        value={tab}
        onChange={(id) => setTab(id as "todo" | "mine")}
      />

      {notice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 p-3 rounded-xl text-xs font-semibold flex items-center gap-2" role="status">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : tab === "todo" ? (
        eligible.length === 0 ? (
          <Empty title={bn ? "রিভিউ দেওয়ার মতো কিছু নেই" : "Nothing to review right now"} body={bn ? "অর্ডার ডেলিভারি হলে এখানে পণ্যগুলো দেখা যাবে।" : "Delivered items show up here so you can review them."} />
        ) : (
          <ul className="space-y-3" data-testid="eligible-list">
            {eligible.map((item) => (
              <li key={item.order_item_id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-4">
                <Thumb url={item.image_url} />
                <div className="min-w-0 flex-1 text-xs">
                  <Link href={`/products/${item.product.slug}`} className="font-bold text-slate-900 dark:text-white hover:text-emerald-600 line-clamp-2">
                    {reviewProductName(item.product, language)}
                  </Link>
                  {reviewVariantLabel(item, language) && <p className="text-slate-500 dark:text-slate-400">{reviewVariantLabel(item, language)}</p>}
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    #{item.order_number} · {formatDate(item.ordered_at, language)}
                  </p>
                </div>
                <button type="button" onClick={() => setDialog({ mode: "create", item })} className="shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-xl transition" data-testid="review-item-button">
                  {bn ? "রিভিউ লিখুন" : "Write a review"}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : mine.length === 0 ? (
        <Empty title={bn ? "আপনি এখনো কোনো রিভিউ লেখেননি" : "You have not written any reviews yet"} body={bn ? "\"রিভিউ বাকি\" ট্যাব থেকে শুরু করুন।" : "Start from the \"To review\" tab."} />
      ) : (
        <ul className="space-y-3" data-testid="my-reviews">
          {mine.map((r) => {
            const reply = replyText(r.reply, language);
            return (
              <li key={r.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/products/${r.product.slug}`} className="font-bold text-slate-900 dark:text-white hover:text-emerald-600">
                      {reviewProductName(r.product, language)}
                    </Link>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Stars value={r.rating} />
                      <span className="text-[11px] text-slate-400">{formatDate(r.created_at, language)}</span>
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${badgeClass(STATUS_TONE[r.status])}`} data-testid={`review-status-${r.status}`}>
                    {bn ? REVIEW_STATUS_LABEL[r.status].bn : REVIEW_STATUS_LABEL[r.status].en}
                  </span>
                </div>
                {r.title && <p className="font-extrabold text-slate-900 dark:text-white">{r.title}</p>}
                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line">{r.body}</p>
                {r.images.length > 0 && (
                  <div className="flex gap-2">
                    {r.images.map((img, i) => (
                      <button key={img.url} type="button" onClick={() => setBox({ images: r.images, index: i })} className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700" aria-label={bn ? "ছবি বড় করুন" : "View photo"}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.thumbnail_url ?? img.url} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                {reply && (
                  <p className="pl-3 border-l-2 border-emerald-500 text-slate-600 dark:text-slate-400">
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">{bn ? "বিক্রেতার উত্তর: " : "Store reply: "}</span>
                    {reply}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => setDialog({ mode: "edit", review: r })} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-100 dark:hover:bg-slate-800" data-testid="review-edit">
                    <Pencil className="w-3.5 h-3.5" /> {bn ? "সম্পাদনা" : "Edit"}
                  </button>
                  <button type="button" onClick={() => setDeleting(r)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40" data-testid="review-delete">
                    <Trash2 className="w-3.5 h-3.5" /> {bn ? "মুছুন" : "Delete"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dialog?.mode === "create" && (
        <ReviewFormDialog
          productName={reviewProductName(dialog.item.product, language)}
          variantLabel={reviewVariantLabel(dialog.item, language)}
          orderItemId={dialog.item.order_item_id}
          onSaved={saved}
          onClose={() => setDialog(null)}
          onFailure={reload}
        />
      )}
      {dialog?.mode === "edit" && <ReviewFormDialog productName={reviewProductName(dialog.review.product, language)} existing={dialog.review} onSaved={saved} onClose={() => setDialog(null)} />}
      {deleting && (
        <ConfirmModal title={bn ? "রিভিউ মুছবেন?" : "Delete this review?"} confirmLabel={bn ? "মুছুন" : "Delete"} busy={busy} onConfirm={() => void remove()} onClose={() => setDeleting(null)}>
          <p>{bn ? "রিভিউ ও এর ছবিগুলো মুছে যাবে।" : "The review and its photos will be removed."}</p>
        </ConfirmModal>
      )}
      {box && <Lightbox images={box.images} index={box.index} onIndex={(index) => setBox({ ...box, index })} onClose={() => setBox(null)} />}
    </AccountShell>
  );
}

function Thumb({ url }: { url: string | null }) {
  return (
    <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" className="w-full h-full object-cover" /> : null}
    </div>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
      <Star className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
      <p className="font-bold text-sm">{title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{body}</p>
    </div>
  );
}
