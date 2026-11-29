"use client";

import React, { useState } from "react";
import { Paperclip } from "lucide-react";
import { Lightbox } from "@/components/common/Lightbox";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import { CUSTOMER_STATUS_LABEL, pick, type Ticket } from "@/lib/api";

const STATUS_CLASS: Record<Ticket["status"], string> = {
  open: "bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300",
  pending_customer: "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300",
  resolved: "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300",
  closed: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
};

export function TicketStatusPill({ status }: { status: Ticket["status"] }) {
  const { language } = useLocale();
  return <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${STATUS_CLASS[status]}`} data-testid="ticket-status">{pick(CUSTOMER_STATUS_LABEL[status], language)}</span>;
}

/** The conversation as the customer sees it: their messages on the right, the store's on the left. */
export function TicketThread({ ticket }: { ticket: Ticket }) {
  const { language } = useLocale();
  const bn = language === "bn";
  const [box, setBox] = useState<{ images: { url: string }[]; index: number } | null>(null);
  return (
    <ol className="space-y-3" data-testid="ticket-thread">
      {(ticket.messages ?? []).map((m) => {
        const mine = m.from === "customer";
        return (
          <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs space-y-1.5 ${mine ? "bg-emerald-600 text-white rounded-br-sm" : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm"}`} data-testid={`message-${m.from}`}>
              <p className={`text-[10px] font-bold ${mine ? "text-emerald-100" : "text-slate-400"}`}>
                {mine ? (bn ? "আপনি" : "You") : bn ? "সাপোর্ট টিম" : "Support team"} · {formatDate(m.created_at, language)}
              </p>
              <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
              {m.attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.attachments.map((a, i) => (
                    <button key={a.url} type="button" onClick={() => setBox({ images: m.attachments, index: i })} className="w-14 h-14 rounded-lg overflow-hidden border border-white/30" aria-label={bn ? "সংযুক্তি দেখুন" : "View attachment"}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={a.thumbnail_url ?? a.url} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                  <Paperclip className="w-3 h-3 self-end opacity-60" />
                </div>
              )}
            </div>
          </li>
        );
      })}
      {box && <Lightbox images={box.images} index={box.index} onIndex={(index) => setBox({ ...box, index })} onClose={() => setBox(null)} />}
    </ol>
  );
}
