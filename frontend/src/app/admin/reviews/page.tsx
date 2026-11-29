"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, EyeOff, ExternalLink, ShieldCheck, X } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { Lightbox } from "@/components/common/Lightbox";
import { Stars } from "@/components/common/StarRating";
import { useStaff } from "@/context/StaffContext";
import { useAdminLanguage, tr } from "@/components/admin/i18n";
import {
  EMPTY_REVIEW_COUNTS,
  REVIEW_STATUS_LABEL,
  adminReviews,
  moderationActionsFor,
  replyPayload,
  reviewProductName,
  type AdminReview,
  type ReviewAction,
  type ReviewCounts,
  type ReviewStatus,
} from "@/lib/api";
import { FlashBar, NoPermission, PageHeading, inputClass, labelClass, primaryButton, smallButton, useFlash, usePagedList } from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Drawer } from "@/components/admin/Drawer";
import { Tabs } from "@/components/admin/Tabs";
import { badgeClass, type BadgeTone } from "@/components/admin/StatusBadge";

const TONE: Record<ReviewStatus, BadgeTone> = { pending: "warning", approved: "success", rejected: "danger", hidden: "neutral" };
const ACTION_LABEL: Record<ReviewAction, { en: string; bn: string }> = {
  approve: { en: "Approve", bn: "অনুমোদন" },
  reject: { en: "Reject", bn: "বাতিল" },
  hide: { en: "Hide", bn: "লুকান" },
};
const ACTION_DONE: Record<ReviewAction, { en: string; bn: string }> = {
  approve: { en: "approved", bn: "অনুমোদিত" },
  reject: { en: "rejected", bn: "বাতিল" },
  hide: { en: "hidden", bn: "লুকানো" },
};

const formatWhen = (iso: string | null): string =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "-";

function StatusPill({ status }: { status: ReviewStatus }) {
  const language = useAdminLanguage();
  return <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${badgeClass(TONE[status])}`}>{tr(REVIEW_STATUS_LABEL[status], language)}</span>;
}

export default function AdminReviewsPage() {
  const { can } = useStaff();
  const toast = useToast();
  const language = useAdminLanguage();
  const bn = language === "bn";
  const canView = can("reviews.view");
  const canModerate = can("reviews.moderate");

  const [counts, setCounts] = useState<ReviewCounts>(EMPTY_REVIEW_COUNTS);
  const [selected, setSelected] = useState<(string | number)[]>([]);
  const [open, setOpen] = useState<AdminReview | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList(
    async (page, signal, { filters }) => {
      const r = await adminReviews.list({ status: filters.status, rating: filters.rating, product: filters.product, q: filters.q, page, perPage: 20 }, signal);
      setCounts(r.counts);
      return r;
    },
    "",
    canView,
    { initialFilters: { status: "pending" } },
  );

  // A new tab, filter or page starts without a selection.
  useEffect(() => setSelected([]), [list.filters, list.page]);

  if (!canView) return <NoPermission what="view reviews" />;

  const tab = list.filters.status ?? "";
  const total = counts.pending + counts.approved + counts.rejected + counts.hidden;

  const replaceRow = (updated: AdminReview) => {
    list.setItems((rows) => rows.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
    // The drawer keeps showing the review after it leaves the current tab.
    setOpen((current) => (current && current.id === updated.id ? { ...current, ...updated } : current));
  };

  const act = async (review: AdminReview, action: ReviewAction) => {
    setBusy(true);
    try {
      replaceRow(await adminReviews.act(review.id, action));
      flash(bn ? `রিভিউ ${ACTION_DONE[action].bn}।` : `Review ${ACTION_DONE[action].en}.`);
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const bulk = async (ids: string[], action: ReviewAction, clear: () => void) => {
    setBusy(true);
    try {
      const r = await adminReviews.bulk(ids, action);
      flash(bn ? `${r.updated}টি রিভিউ ${ACTION_DONE[action].bn}।` : `${r.updated} ${r.updated === 1 ? "review" : "reviews"} ${ACTION_DONE[action].en}.`);
      clear();
      list.reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<AdminReview>[] = [
    {
      key: "review",
      header: { en: "Review", bn: "রিভিউ" },
      cell: (r) => (
        <div className="max-w-md">
          <Stars value={r.rating} />
          {r.title && <p className="font-bold text-slate-900 dark:text-white mt-0.5">{r.title}</p>}
          <p className="text-slate-600 dark:text-slate-400 line-clamp-2">{r.body}</p>
          {r.images.length > 0 && <p className="text-[10px] text-slate-400 mt-0.5">{r.images.length} {bn ? "টি ছবি" : r.images.length === 1 ? "photo" : "photos"}</p>}
        </div>
      ),
    },
    { key: "product", header: { en: "Product", bn: "পণ্য" }, cell: (r) => <span className="font-semibold text-slate-800 dark:text-slate-200">{reviewProductName(r.product, language)}</span> },
    {
      key: "customer",
      header: { en: "Customer", bn: "কাস্টমার" },
      cell: (r) => (
        <span className="inline-flex items-center gap-1">
          {r.customer.name}
          {r.verified_purchase && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-label={bn ? "যাচাইকৃত ক্রেতা" : "Verified purchase"} />}
        </span>
      ),
    },
    { key: "status", header: { en: "Status", bn: "অবস্থা" }, cell: (r) => <StatusPill status={r.status} /> },
    { key: "date", header: { en: "Date", bn: "তারিখ" }, cell: (r) => <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatWhen(r.created_at)}</span> },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <PageHeading eyebrow="Marketing" title={bn ? "রিভিউ" : "Reviews"} subtitle={bn ? "কাস্টমারের রিভিউ অনুমোদন ও উত্তর দিন।" : "Moderate customer reviews and reply as the store."} />
      <FlashBar message={flashMessage} />

      <Tabs
        tabs={[
          { id: "pending", label: { en: "Pending", bn: "অপেক্ষমাণ" }, count: counts.pending },
          { id: "approved", label: { en: "Approved", bn: "অনুমোদিত" }, count: counts.approved },
          { id: "rejected", label: { en: "Rejected", bn: "বাতিল" }, count: counts.rejected },
          { id: "hidden", label: { en: "Hidden", bn: "লুকানো" }, count: counts.hidden },
          { id: "", label: { en: "All", bn: "সব" }, count: total },
        ]}
        value={tab}
        onChange={(id) => list.setFilter("status", id)}
        label={{ en: "Review status", bn: "রিভিউয়ের অবস্থা" }}
      />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Search title or text", bn: "শিরোনাম বা লেখা খুঁজুন" } }}
        selects={[
          { key: "rating", label: { en: "Rating", bn: "রেটিং" }, allLabel: { en: "All ratings", bn: "সব রেটিং" }, options: [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ★` })) },
        ]}
        extra={
          <input
            type="number"
            min={1}
            inputMode="numeric"
            value={list.filters.product ?? ""}
            onChange={(e) => list.setFilter("product", e.target.value)}
            placeholder={bn ? "পণ্য আইডি" : "Product id"}
            aria-label={bn ? "পণ্য আইডি" : "Product id"}
            className="px-3 py-2 w-32 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
          />
        }
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          caption={{ en: "Reviews", bn: "রিভিউ" }}
          columns={columns}
          rows={list.items}
          rowKey={(r) => r.id}
          loading={list.loading}
          selectable={canModerate}
          selected={selected}
          onSelectionChange={setSelected}
          bulkActions={(rows, clear) => (
            <div className="flex gap-2">
              {(["approve", "reject", "hide"] as ReviewAction[]).map((a) => (
                <button key={a} type="button" disabled={busy} onClick={() => void bulk(rows.map((r) => r.id), a, clear)} className={smallButton} data-testid={`bulk-${a}`}>
                  {tr(ACTION_LABEL[a], language)}
                </button>
              ))}
            </div>
          )}
          onRowClick={setOpen}
          rowProps={(r) => ({ "data-testid": `review-row-${r.id}` })}
          meta={list.meta}
          onPage={list.setPage}
          emptyTitle={{ en: "No reviews here", bn: "এখানে কোনো রিভিউ নেই" }}
          emptyBody={{ en: "Reviews appear when customers review delivered orders.", bn: "ডেলিভারির পর কাস্টমাররা রিভিউ দিলে এখানে দেখা যাবে।" }}
        />
      )}

      <ReviewDrawer
        review={open}
        canModerate={canModerate}
        busy={busy}
        onClose={() => setOpen(null)}
        onAction={(r, a) => void act(r, a)}
        onReplied={(updated) => {
          replaceRow(updated);
          flash(bn ? "উত্তর সংরক্ষিত হয়েছে।" : "Reply saved.");
        }}
      />
    </div>
  );
}

function ReviewDrawer({
  review,
  canModerate,
  busy,
  onClose,
  onAction,
  onReplied,
}: {
  review: AdminReview | null;
  canModerate: boolean;
  busy: boolean;
  onClose: () => void;
  onAction: (review: AdminReview, action: ReviewAction) => void;
  onReplied: (review: AdminReview) => void;
}) {
  const toast = useToast();
  const language = useAdminLanguage();
  const bn = language === "bn";
  const [en, setEn] = useState("");
  const [bnText, setBnText] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [box, setBox] = useState<number | null>(null);

  // Start the editor from the saved reply whenever another review opens.
  const reviewId = review?.id;
  useEffect(() => {
    setEn(review?.reply?.body_en ?? "");
    setBnText(review?.reply?.body_bn ?? "");
    setProblem(null);
    setBox(null);
    // only when a different review opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewId]);

  const save = async () => {
    if (!review) return;
    const body = replyPayload({ reply_en: en, reply_bn: bnText });
    if (!body) return setProblem(bn ? "অন্তত একটি ভাষায় উত্তর লিখুন।" : "Write the reply in at least one language.");
    setProblem(null);
    setSaving(true);
    try {
      onReplied(await adminReviews.reply(review.id, body));
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer open={!!review} title={{ en: "Review", bn: "রিভিউ" }} subtitle={review ? reviewProductName(review.product, language) : undefined} onClose={onClose} width="max-w-lg">
      {review && (
        <>
          <div className="flex items-center justify-between">
            <Stars value={review.rating} size="w-4 h-4" />
            <StatusPill status={review.status} />
          </div>
          {review.title && <p className="font-extrabold text-sm text-slate-900 dark:text-white">{review.title}</p>}
          <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line">{review.body}</p>

          {review.images.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {review.images.map((img, i) => (
                <button key={img.url} type="button" onClick={() => setBox(i)} className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700" aria-label={bn ? "ছবি বড় করুন" : "View photo"}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.thumbnail_url ?? img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
          {box !== null && <Lightbox images={review.images} index={box} onIndex={setBox} onClose={() => setBox(null)} />}

          <dl className="grid grid-cols-2 gap-3 text-[11px] bg-slate-50 dark:bg-slate-950 rounded-xl p-3">
            <div>
              <dt className="text-slate-400 uppercase font-bold">{bn ? "কাস্টমার" : "Customer"}</dt>
              <dd className="font-semibold text-slate-800 dark:text-slate-200">
                {review.customer.name} {review.verified_purchase && <span className="text-emerald-600">({bn ? "যাচাইকৃত" : "verified"})</span>}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 uppercase font-bold">{bn ? "তারিখ" : "Submitted"}</dt>
              <dd className="font-semibold text-slate-800 dark:text-slate-200">{formatWhen(review.created_at)}</dd>
            </div>
            <div>
              <dt className="text-slate-400 uppercase font-bold">{bn ? "পণ্য" : "Product"}</dt>
              <dd>
                <Link href={`/products/${review.product.slug}`} target="_blank" className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline">
                  {reviewProductName(review.product, language)} <ExternalLink className="w-3 h-3" />
                </Link>
              </dd>
            </div>
            {review.order && (
              <div>
                <dt className="text-slate-400 uppercase font-bold">{bn ? "অর্ডার" : "Order"}</dt>
                <dd>
                  <Link href={`/admin/orders/${review.order.id}`} className="font-mono font-semibold text-emerald-600 hover:underline">#{review.order.order_number}</Link>
                </dd>
              </div>
            )}
            {review.moderated_by && (
              <div className="col-span-2">
                <dt className="text-slate-400 uppercase font-bold">{bn ? "মডারেশন" : "Moderated by"}</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-200">
                  {review.moderated_by.name} · {formatWhen(review.moderated_at)}
                </dd>
              </div>
            )}
          </dl>

          {canModerate && (
            <div className="flex flex-wrap gap-2" data-testid="moderation-actions">
              {moderationActionsFor(review.status).map((a) => (
                <button key={a} type="button" disabled={busy} onClick={() => onAction(review, a)} className={smallButton} data-testid={`action-${a}`}>
                  {a === "approve" ? <Check className="w-3 h-3 inline mr-1" /> : a === "reject" ? <X className="w-3 h-3 inline mr-1" /> : <EyeOff className="w-3 h-3 inline mr-1" />}
                  {tr(ACTION_LABEL[a], language)}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="font-extrabold text-slate-900 dark:text-white">{bn ? "বিক্রেতার উত্তর" : "Seller reply"}</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{bn ? "এটি রিভিউয়ের নিচে সবার জন্য দেখা যাবে। আবার সংরক্ষণ করলে আগেরটি বদলে যায়।" : "Shown publicly under the review. Saving again replaces it."}</p>
            <div>
              <label className={labelClass} htmlFor="reply-en">English</label>
              <textarea id="reply-en" rows={3} maxLength={2000} value={en} disabled={!canModerate} onChange={(e) => setEn(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="reply-bn">বাংলা</label>
              <textarea id="reply-bn" rows={3} maxLength={2000} value={bnText} disabled={!canModerate} onChange={(e) => setBnText(e.target.value)} className={inputClass} />
            </div>
            {problem && <p className="text-rose-600 dark:text-rose-400" role="alert">{problem}</p>}
            {canModerate && (
              <div className="flex justify-end">
                <button type="button" disabled={saving} onClick={() => void save()} className={primaryButton} data-testid="save-reply">
                  {saving ? (bn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : bn ? "উত্তর সংরক্ষণ" : "Save reply"}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </Drawer>
  );
}
