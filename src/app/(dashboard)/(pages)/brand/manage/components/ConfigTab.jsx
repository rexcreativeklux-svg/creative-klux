"use client";

/**
 * Configuration — brand defaults the app actually reads (backend Dec 26 2026):
 *
 *   Timezone        the posting plan's default, and how the copilot reads
 *                   "tomorrow at 9" when the user names no zone
 *   Language        what the copilot writes in — replies, captions and posts
 *   Smart Inbox     which copilot answers this brand's DMs and comments
 *
 * GET / PUT /brands/{id}/settings. Owners and admins edit; members see them.
 */

import { useEffect, useMemo, useState } from "react";
import { Clock, Languages, Inbox, Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { useManageApi } from "../lib/useManageApi";

/** Every IANA zone the browser knows, with the current UTC offset. */
function useTimezones() {
  return useMemo(() => {
    let zones = [];
    try {
      zones = Intl.supportedValuesOf("timeZone");
    } catch {
      zones = ["UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Europe/London", "Africa/Lagos"];
    }
    const now = new Date();
    return zones.map((tz) => {
      let offset = "";
      try {
        offset = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
          .formatToParts(now)
          .find((p) => p.type === "timeZoneName")?.value || "";
      } catch {
        // Older browsers: name only.
      }
      return { value: tz, label: `${tz.replace(/_/g, " ")}${offset ? ` (${offset})` : ""}` };
    });
  }, []);
}

export default function ConfigTab({ brandId }) {
  const api = useManageApi();
  const timezones = useTimezones();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ timezone: "", language: "", inbox_copilot_id: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api.getBrandSettings(brandId).then((res) => {
      if (!alive) return;
      if (!res.ok) {
        setError(res.message || "Couldn't load this brand's configuration.");
        return;
      }
      const d = res.data?.data || {};
      setData(d);
      setForm({
        timezone: d.timezone || "UTC",
        language: d.language || "English",
        inbox_copilot_id: d.inbox_copilot_id ? String(d.inbox_copilot_id) : "",
      });
    });
    return () => {
      alive = false;
    };
  }, [api, brandId]);

  const dirty =
    data &&
    (form.timezone !== (data.timezone || "UTC") ||
      form.language !== (data.language || "English") ||
      form.inbox_copilot_id !== (data.inbox_copilot_id ? String(data.inbox_copilot_id) : ""));

  const save = async () => {
    setSaving(true);
    const res = await api.updateBrandSettings(brandId, {
      timezone: form.timezone,
      language: form.language,
      inbox_copilot_id: form.inbox_copilot_id ? Number(form.inbox_copilot_id) : null,
    });
    setSaving(false);
    if (res.ok) {
      setData(res.data?.data || data);
      toast.success("Brand settings saved.");
    } else {
      toast.error(res.message || "Couldn't save the settings.");
    }
  };

  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 bg-surface px-5 py-10 text-center text-sm text-gray-600">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-surface px-5 py-6 text-sm text-gray-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading configuration…
      </div>
    );
  }

  const disabled = !data.can_edit;
  const selectClass =
    "w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-[#155dfc] focus:outline-none disabled:cursor-not-allowed disabled:text-gray-500";

  return (
    <div className="flex flex-col gap-4">
      {disabled && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          Only the brand&apos;s owner and admins can change these.
        </p>
      )}

      <Field
        icon={Clock}
        title="Timezone"
        hint="Default for the posting plan and scheduled posts, and how the copilot reads times like “tomorrow at 9 AM”."
      >
        <select
          value={form.timezone}
          onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
          disabled={disabled}
          className={selectClass}
        >
          {!timezones.some((t) => t.value === form.timezone) && form.timezone && (
            <option value={form.timezone}>{form.timezone}</option>
          )}
          {timezones.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        icon={Languages}
        title="Language"
        hint="What the copilot writes in: its replies, Smart Inbox answers, captions and the posts it plans."
      >
        <select
          value={form.language}
          onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
          disabled={disabled}
          className={selectClass}
        >
          {(data.languages || ["English"]).map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </Field>

      <Field
        icon={Inbox}
        title="Smart Inbox copilot"
        hint="The copilot that answers this brand's DMs and comments. Choose Nobody to answer them yourself."
      >
        <select
          value={form.inbox_copilot_id}
          onChange={(e) => setForm((f) => ({ ...f, inbox_copilot_id: e.target.value }))}
          disabled={disabled}
          className={selectClass}
        >
          <option value="">Nobody — I reply myself</option>
          {(data.copilots || []).map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>
        {(data.copilots || []).length === 0 && (
          <p className="mt-1.5 text-xs text-gray-400">This brand has no copilots yet.</p>
        )}
      </Field>

      {!disabled && (
        <div>
          <button
            onClick={save}
            disabled={!dirty || saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#155dfc] px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Save changes
          </button>
        </div>
      )}
    </div>
  );
}

function Field({ icon: Icon, title, hint, children }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-surface p-5">
      <div className="mb-3 flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#155dfc]">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{hint}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
