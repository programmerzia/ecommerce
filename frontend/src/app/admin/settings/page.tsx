"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Lock, RotateCcw, Save } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import {
  ApiError,
  VAT_KEY,
  adminSettings,
  groupLabel,
  inputKind,
  orderGroups,
  serializeError,
  settingFieldErrors,
  settingLabel,
  settingToText,
  settingsDraftToPayload,
  settingsToDraft,
  type AdminSetting,
  type SerializedApiError,
  type SettingsDraft,
} from "@/lib/api";
import { FieldError, FlashBar, NoPermission, PageHeading, cardClass, inputClass, labelClass, primaryButton, useFlash } from "@/components/admin/ui";
import { Tabs } from "@/components/admin/Tabs";

const helpText = (s: AdminSetting): string => (s.key === VAT_KEY ? "VAT added to orders, in percent (0 for none)." : s.description.replace(/\s*\(poisha\)\.?$/, "."));

export default function AdminSettingsPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const toast = useToast();
  const bn = language === "bn";
  const canView = can("settings.view");
  const [forbidden, setForbidden] = useState(false);
  const canUpdate = can("settings.update") && !forbidden;

  const [settings, setSettings] = useState<AdminSetting[] | null>(null);
  const [draft, setDraft] = useState<SettingsDraft>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<SerializedApiError | null>(null);
  const [savingGroup, setSavingGroup] = useState<string | null>(null);
  const [tab, setTab] = useState("store");
  const [reloadKey, setReloadKey] = useState(0);
  const [flashMessage, flash] = useFlash();

  useEffect(() => {
    if (!canView) return;
    let cancelled = false;
    adminSettings
      .list()
      .then((list) => {
        if (cancelled) return;
        setSettings(list);
        setDraft(settingsToDraft(list));
        setLoadError(null);
      })
      .catch((e) => !cancelled && setLoadError(serializeError(e)));
    return () => {
      cancelled = true;
    };
  }, [canView, reloadKey]);

  const groups = useMemo(() => {
    const out = new Map<string, AdminSetting[]>();
    for (const s of settings ?? []) out.set(s.group, [...(out.get(s.group) ?? []), s]);
    return out;
  }, [settings]);
  const groupNames = useMemo(() => orderGroups([...groups.keys()]), [groups]);
  const active = groups.has(tab) ? tab : (groupNames[0] ?? "store");
  const items = groups.get(active) ?? [];

  const dirtyIn = (list: AdminSetting[]) => list.filter((s) => (draft[s.key] ?? "") !== settingToText(s, s.value)).map((s) => s.key);
  const dirty = dirtyIn(items);

  if (!canView) return <NoPermission what={bn ? "সেটিংস দেখার" : "view settings"} />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = settingsDraftToPayload(items, draft);
    if (!result.ok) return setErrors((prev) => ({ ...prev, ...result.errors }));
    if (Object.keys(result.changes).length === 0) return flash(bn ? "সংরক্ষণের কিছু নেই।" : "Nothing to save.");
    setErrors({});
    setSavingGroup(active);
    try {
      // the API answers with every setting: show what it stored, not what was typed. Other tabs' unsaved edits stay.
      const list = await adminSettings.update(result.changes);
      const typedElsewhere = Object.fromEntries(Object.entries(draft).filter(([key]) => !items.some((s) => s.key === key)));
      setSettings(list);
      setDraft({ ...settingsToDraft(list), ...typedElsewhere });
      const n = Object.keys(result.changes).length;
      flash(bn ? `${n}টি সেটিং সংরক্ষিত হয়েছে।` : `Saved ${n} setting${n === 1 ? "" : "s"}.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) setForbidden(true); // the role cannot edit: show the read-only state
      else if (err instanceof ApiError && err.code === "VALIDATION_FAILED") setErrors(settingFieldErrors(err.errors));
      else toast.error(err);
    } finally {
      setSavingGroup(null);
    }
  };

  const set = (key: string, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeading
        eyebrow={bn ? "কনফিগারেশন" : "Configuration"}
        title={bn ? "স্টোর সেটিংস" : "Store Settings"}
        subtitle={bn ? "স্টোরের তথ্য, ডেলিভারি, ক্যাশ অন ডেলিভারি, রিটার্ন ও ট্যাক্স। টাকার অঙ্ক টাকায় লিখুন; সার্ভার পয়সায় রাখে।" : "Store details, delivery, cash on delivery, returns and tax. Amounts are in taka; the server stores them in poisha."}
      />
      <FlashBar message={flashMessage} />

      {!canUpdate && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 px-4 py-3 text-xs" role="status" data-testid="settings-readonly">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {bn
              ? "আপনি সেটিংস দেখতে পারেন, কিন্তু বদলানোর অনুমতি (settings.update) নেই। শুধু অ্যাডমিন বদলাতে পারেন।"
              : "You can view the settings but not change them: your role lacks the settings.update permission. Ask an admin to make changes."}
          </span>
        </div>
      )}

      {loadError ? (
        <ErrorState error={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : !settings ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <Tabs tabs={groupNames.map((g) => ({ id: g, label: groupLabel(g) }))} value={active} onChange={setTab} panelId="settings-panel" label={{ en: "Setting groups", bn: "সেটিং গ্রুপ" }} />
          <form onSubmit={save} className="space-y-5" noValidate id="settings-panel" role="tabpanel" aria-labelledby={`tab-${active}`} data-testid="settings-form">
            <section className={`${cardClass} p-5 space-y-4`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {items.map((s) => {
                  const kind = inputKind(s);
                  const isDirty = dirty.includes(s.key);
                  const id = `set-${s.key}`;
                  const wide = kind === "textarea" || kind === "bool";
                  const common = { id, value: draft[s.key] ?? "", disabled: !canUpdate, "data-testid": `setting-${s.key}` } as const;
                  return (
                    <div key={s.key} className={wide ? "sm:col-span-2" : ""}>
                      {kind === "bool" ? (
                        <label className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
                          <input
                            id={id}
                            type="checkbox"
                            role="switch"
                            checked={draft[s.key] === "true"}
                            disabled={!canUpdate}
                            onChange={(e) => set(s.key, e.target.checked ? "true" : "false")}
                            className="mt-0.5 accent-emerald-600 w-4 h-4"
                            data-testid={`setting-${s.key}`}
                          />
                          <span>
                            <span className="block font-bold text-slate-800 dark:text-slate-200">
                              {settingLabel(s)} {isDirty && <span className="text-amber-500 font-normal">({bn ? "অসংরক্ষিত" : "unsaved"})</span>}
                            </span>
                            <span className="block text-slate-500 dark:text-slate-400">{helpText(s)}</span>
                          </span>
                        </label>
                      ) : (
                        <>
                          <label className={labelClass} htmlFor={id}>
                            {settingLabel(s)} {isDirty && <span className="text-amber-500 font-normal">({bn ? "অসংরক্ষিত" : "unsaved"})</span>}
                          </label>
                          {kind === "textarea" ? (
                            <textarea {...common} rows={2} onChange={(e) => set(s.key, e.target.value)} className={inputClass} />
                          ) : (
                            <div className="relative">
                              {kind === "money" && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">৳</span>}
                              <input
                                {...common}
                                type={kind === "url" ? "url" : kind === "email" ? "email" : "text"}
                                inputMode={kind === "money" || kind === "percent" ? "decimal" : kind === "int" ? "numeric" : kind === "url" ? "url" : undefined}
                                placeholder={kind === "url" ? "https://" : undefined}
                                onChange={(e) => set(s.key, e.target.value)}
                                className={`${inputClass} ${kind === "money" ? "pl-7" : ""} ${kind === "percent" ? "pr-7" : ""} ${["money", "percent", "int"].includes(kind) ? "font-mono" : ""}`}
                              />
                              {kind === "percent" && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">%</span>}
                            </div>
                          )}
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                            {helpText(s)} {bn ? "ডিফল্ট" : "Default"}: <span className="font-mono">{settingToText(s, s.default) || (bn ? "ফাঁকা" : "empty")}</span>
                          </p>
                        </>
                      )}
                      <FieldError message={errors[s.key]} />
                    </div>
                  );
                })}
              </div>
            </section>

            {canUpdate && (
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={dirty.length === 0 || savingGroup !== null}
                  onClick={() => {
                    setDraft((d) => ({ ...d, ...Object.fromEntries(items.map((s) => [s.key, settingToText(s, s.value)])) }));
                    setErrors({});
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {bn ? "বাতিল" : "Discard changes"}
                </button>
                <button type="submit" disabled={savingGroup !== null || dirty.length === 0} className={primaryButton} data-testid="settings-save">
                  <Save className="w-4 h-4" />
                  {savingGroup ? (bn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : `${bn ? "সংরক্ষণ" : "Save"} ${groupLabel(active)}${dirty.length ? ` (${dirty.length})` : ""}`}
                </button>
              </div>
            )}
          </form>
        </>
      )}
    </div>
  );
}
