"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MapPin, Pencil, Plus, Star, Trash2, AlertCircle } from "lucide-react";
import { AccountShell } from "@/components/account/AccountShell";
import { AddressFormDialog } from "@/components/account/AddressFormDialog";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { ErrorState } from "@/components/common/ErrorState";
import { useToast } from "@/components/common/ToastProvider";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { ADDRESS_LIMIT, addressArea, addressLabelText, addressesApi, serializeError, sortAddresses, type SavedAddress, type SerializedApiError } from "@/lib/api";

export default function AccountAddressesPage() {
  const { language } = useLocale();
  const { user } = useAuth();
  const toast = useToast();
  const bn = language === "bn";

  const [list, setList] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialog, setDialog] = useState<{ existing?: SavedAddress } | null>(null);
  const [deleting, setDeleting] = useState<SavedAddress | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setLoading(true);
    addressesApi
      .list(controller.signal)
      .then((r) => {
        setList(r);
        setError(null);
      })
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [user, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const atLimit = list.length >= ADDRESS_LIMIT;

  const makeDefault = async (a: SavedAddress) => {
    setBusy(true);
    try {
      await addressesApi.makeDefault(a.id);
      reload();
      toast.success(bn ? "ডিফল্ট ঠিকানা বদলানো হয়েছে" : "Default address changed");
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await addressesApi.remove(deleting.id);
      setList((l) => l.filter((a) => a.id !== deleting.id));
      setDeleting(null);
      reload();
      toast.success(bn ? "ঠিকানা মুছে ফেলা হয়েছে" : "Address deleted");
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountShell
      title={bn ? "সংরক্ষিত ঠিকানা" : "Saved Addresses"}
      subtitle={bn ? `চেকআউটে দ্রুত বেছে নিতে ${ADDRESS_LIMIT}টি পর্যন্ত ঠিকানা রাখুন।` : `Keep up to ${ADDRESS_LIMIT} addresses to pick at checkout.`}
      icon={<MapPin className="w-5 h-5 text-emerald-600" />}
      signInPrompt={bn ? "ঠিকানা দেখতে সাইন ইন করুন" : "Sign in to manage your addresses"}
      action={
        <button type="button" onClick={() => setDialog({})} disabled={atLimit} title={atLimit ? (bn ? "সর্বোচ্চ সীমায় পৌঁছেছেন" : "Address limit reached") : undefined} className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition" data-testid="add-address">
          <Plus className="w-4 h-4" /> {bn ? "নতুন ঠিকানা" : "Add address"}
        </button>
      }
    >
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <div className="grid sm:grid-cols-2 gap-4" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
          <MapPin className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="font-bold text-sm">{bn ? "কোনো সংরক্ষিত ঠিকানা নেই" : "No saved addresses yet"}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "একটি ঠিকানা যোগ করুন, চেকআউট সহজ হবে।" : "Add one to make checkout quicker."}</p>
        </div>
      ) : (
        <ul className="grid sm:grid-cols-2 gap-4" data-testid="address-list">
          {sortAddresses(list).map((a) => (
            <li key={a.id} className={`rounded-2xl border p-4 text-xs space-y-1.5 bg-white dark:bg-slate-900 ${a.is_default ? "border-emerald-500" : "border-slate-200 dark:border-slate-800"} ${a.serviceable ? "" : "opacity-80"}`} data-testid="address-card">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-slate-900 dark:text-white">{addressLabelText(a.label, language)}</span>
                {a.is_default && <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">{bn ? "ডিফল্ট" : "Default"}</span>}
              </div>
              <p className="font-bold text-slate-800 dark:text-slate-200">{a.recipient_name}</p>
              <p className="text-slate-700 dark:text-slate-300">
                {a.address_line}
                {a.landmark ? ` (${a.landmark})` : ""}
              </p>
              <p className="text-slate-500 dark:text-slate-400">{addressArea(a, language) || (bn ? "এলাকা বন্ধ" : "Area unavailable")}</p>
              <p className="font-mono text-slate-600 dark:text-slate-400">{a.phone}</p>
              {!a.serviceable && (
                <p className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300" data-testid="not-serviceable">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  {bn ? "এই এলাকায় এখন ডেলিভারি বন্ধ। ঠিকানা সম্পাদনা করে অন্য এলাকা বেছে নিন।" : "We no longer deliver here. Edit the address to choose another area."}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1.5">
                {!a.is_default && (
                  <button type="button" disabled={busy || !a.serviceable} onClick={() => void makeDefault(a)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" data-testid="make-default">
                    <Star className="w-3.5 h-3.5" /> {bn ? "ডিফল্ট করুন" : "Make default"}
                  </button>
                )}
                <button type="button" onClick={() => setDialog({ existing: a })} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-100 dark:hover:bg-slate-800" data-testid="edit-address">
                  <Pencil className="w-3.5 h-3.5" /> {bn ? "সম্পাদনা" : "Edit"}
                </button>
                <button type="button" onClick={() => setDeleting(a)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40" data-testid="delete-address">
                  <Trash2 className="w-3.5 h-3.5" /> {bn ? "মুছুন" : "Delete"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {atLimit && !loading && <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? `আপনি সর্বোচ্চ ${ADDRESS_LIMIT}টি ঠিকানা রেখেছেন। নতুন যোগ করতে একটি মুছুন।` : `You have reached the limit of ${ADDRESS_LIMIT} addresses. Delete one to add another.`}</p>}

      {dialog && (
        <AddressFormDialog
          existing={dialog.existing}
          defaults={{ name: user?.name, phone: user?.phone }}
          onSaved={() => {
            setDialog(null);
            reload();
            toast.success(bn ? "ঠিকানা সংরক্ষিত হয়েছে" : "Address saved");
          }}
          onClose={() => setDialog(null)}
          onLimit={reload}
        />
      )}
      {deleting && (
        <ConfirmModal title={bn ? "ঠিকানা মুছবেন?" : "Delete this address?"} confirmLabel={bn ? "মুছুন" : "Delete"} busy={busy} onConfirm={() => void remove()} onClose={() => setDeleting(null)}>
          <p>
            {deleting.address_line}, {addressArea(deleting, language)}
          </p>
          {deleting.is_default && list.length > 1 && <p>{bn ? "সবচেয়ে সাম্প্রতিক ঠিকানাটি নতুন ডিফল্ট হবে।" : "Your most recent address becomes the new default."}</p>}
        </ConfirmModal>
      )}
    </AccountShell>
  );
}
