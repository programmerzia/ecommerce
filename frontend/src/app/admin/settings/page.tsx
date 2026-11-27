"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import {
  ApiError,
  VAT_KEY,
  adminSettings,
  groupLabel,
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

export default function AdminSettingsPage() {
  const { can } = useStaff();
  const toast = useToast();
  const canView = can("settings.view");
  const canUpdate = can("settings.update");

  const [settings, setSettings] = useState<AdminSetting[] | null>(null);
  const [draft, setDraft] = useState<SettingsDraft>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<SerializedApiError | null>(null);
  const [saving, setSaving] = useState(false);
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
    return [...out.entries()];
  }, [settings]);

  const dirty = useMemo(() => (settings ?? []).filter((s) => (draft[s.key] ?? "") !== settingToText(s, s.value)).map((s) => s.key), [settings, draft]);

  if (!canView) return <NoPermission what="view settings" />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const result = settingsDraftToPayload(settings, draft);
    if (!result.ok) return setErrors(result.errors);
    if (Object.keys(result.changes).length === 0) return flash("Nothing to save.");
    setErrors({});
    setSaving(true);
    try {
      // the API answers with every setting: show what it stored, not what was typed
      const list = await adminSettings.update(result.changes);
      setSettings(list);
      setDraft(settingsToDraft(list));
      flash(`Saved ${Object.keys(result.changes).length} setting${Object.keys(result.changes).length === 1 ? "" : "s"}.`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") setErrors(settingFieldErrors(err.errors));
      else toast.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeading eyebrow="Configuration" title="Store Settings" subtitle="Delivery, cash on delivery, returns, tax and store details. Amounts are in taka; the server stores them in poisha." />
      <FlashBar message={flashMessage} />

      {loadError ? (
        <ErrorState error={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : !settings ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <form onSubmit={save} className="space-y-5" noValidate data-testid="settings-form">
          {groups.map(([group, items]) => (
            <section key={group} className={`${cardClass} p-5 space-y-4`}>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">{groupLabel(group)}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {items.map((s) => {
                  const isDirty = dirty.includes(s.key);
                  const wide = s.key === "store_address";
                  return (
                    <div key={s.key} className={wide ? "sm:col-span-2" : ""}>
                      <label className={labelClass} htmlFor={`set-${s.key}`}>
                        {settingLabel(s)} {isDirty && <span className="text-amber-500 font-normal">(unsaved)</span>}
                      </label>
                      {wide ? (
                        <textarea id={`set-${s.key}`} rows={2} value={draft[s.key] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [s.key]: e.target.value }))} disabled={!canUpdate} className={inputClass} />
                      ) : (
                        <input
                          id={`set-${s.key}`}
                          type={s.key === "store_email" ? "email" : "text"}
                          inputMode={s.type === "string" ? undefined : "decimal"}
                          value={draft[s.key] ?? ""}
                          onChange={(e) => setDraft((d) => ({ ...d, [s.key]: e.target.value }))}
                          disabled={!canUpdate}
                          className={`${inputClass} ${s.type === "string" ? "" : "font-mono"}`}
                          data-testid={`setting-${s.key}`}
                        />
                      )}
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                        {s.key === VAT_KEY ? "VAT added to orders, in percent (0 for none)." : s.description.replace(/\s*\(poisha\)\.?$/, ".")}
                        {" "}Default: <span className="font-mono">{settingToText(s, s.default) || "empty"}</span>
                      </p>
                      <FieldError message={errors[s.key]} />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          {canUpdate && (
            <div className="flex items-center justify-end gap-3">
              <button type="button" disabled={dirty.length === 0 || saving} onClick={() => { setDraft(settingsToDraft(settings)); setErrors({}); }} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-40">
                <RotateCcw className="w-3.5 h-3.5" /> Discard changes
              </button>
              <button type="submit" disabled={saving || dirty.length === 0} className={primaryButton} data-testid="settings-save">
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : `Save changes${dirty.length ? ` (${dirty.length})` : ""}`}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
