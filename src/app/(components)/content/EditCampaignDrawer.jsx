"use client";

// app/(components)/content/EditCampaignDrawer.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Edit an ad campaign (POST ads/edit, Dec 6 2026 doc). The fields are the
// network's `campaign` list in social/capabilities — nothing is assumed per
// network. Only changed fields are sent. Turning a campaign on asks first,
// since it starts spending. A refusal is shown as the server wrote it.
//
// The campaign list doesn't say which unit its budget is in (Meta sends minor
// units, Google whole units), so the budget box starts empty and the current
// budget is shown as the list shows it — an empty box means "leave it".

import { useState } from "react";
import { AlertTriangle, Info, Loader2, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import Drawer from "@/app/(components)/ui/Drawer";
import { Toggle } from "@/app/(dashboard)/(pages)/copilot/[id]/_components/settings/settingsUi";
import useReconnect from "@/app/(components)/integrations/useReconnect";
import { asksReconnect, editAd } from "@/(lib)/socialApi";
import { metricLabel } from "@/(lib)/postMetrics";
import { useAuth } from "@/context/AuthContext";

const inputCls =
  "w-full rounded-lg border border-gray-200 bg-surface px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#003dda]";

const isLive = (status) => /active|enabled|running|live/i.test(status || "");
const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/**
 * @param {object|null} props.campaign     A campaign row (AdsInsightsPage), or null when closed.
 * @param {string[]}    props.fields       capabilities[network].campaign
 * @param {string}      [props.notEditable] capabilities[network].not_editable
 * @param {string}      props.currentBudget The budget as the table shows it.
 * @param {string}      props.networkLabel
 * @param {Function}    props.onClose
 * @param {Function}    props.onSaved      (campaign, sentChanges, response) after a success.
 */
export default function EditCampaignDrawer({ campaign, ...rest }) {
  return (
    <Drawer isOpen={!!campaign} onClose={rest.onClose} side="right" label="Edit campaign" zIndex={100} className="w-[min(30rem,100vw)] max-w-full">
      {campaign && <EditForm key={campaign.id} campaign={campaign} {...rest} />}
    </Drawer>
  );
}

function EditForm({ campaign, fields, notEditable, currentBudget, networkLabel, onClose, onSaved }) {
  const { activeBrandId } = useAuth();
  const { reconnect, reconnecting } = useReconnect();
  const start = {
    name: campaign.project_title || "",
    status: campaign.status || "",
    daily_budget: "",
    end_date: "",
    bid: "",
  };
  const [values, setValues] = useState(start);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [confirmLive, setConfirmLive] = useState(false);
  const set = (k, v) => setValues((s) => ({ ...s, [k]: v }));

  const changes = {};
  for (const f of fields) {
    if (f === "status") {
      if (isLive(values.status) !== isLive(start.status)) changes.status = isLive(values.status) ? "ACTIVE" : "PAUSED";
    } else if (f === "daily_budget" || f === "bid") {
      if (values[f] !== "") changes[f] = Number(values[f]);
    } else if (values[f] !== start[f] && values[f] !== "") changes[f] = values[f];
  }
  const changed = Object.keys(changes);
  const goingLive = changes.status === "ACTIVE";

  const save = async () => {
    if (!changed.length) return;
    if (goingLive && !confirmLive) {
      setConfirmLive(true);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await editAd({ platform: campaign.platform, level: "campaign", id: campaign.post_id, changes, brandId: activeBrandId });
      const done = Array.isArray(res?.changed) && res.changed.length ? res.changed : changed;
      toast.success(`Saved on ${networkLabel}: ${done.map(metricLabel).join(", ")}`);
      onSaved?.(campaign, changes, res);
      onClose();
    } catch (err) {
      setError(err.message);
      setConfirmLive(false);
    } finally {
      setSaving(false);
    }
  };

  const control = (f) => {
    if (f === "status") {
      const on = isLive(values.status);
      return (
        <div className="flex items-center gap-3">
          <Toggle checked={on} onChange={(v) => set("status", v ? "ACTIVE" : "PAUSED")} label="Status" />
          <span className="text-sm text-gray-600">
            {on ? "Active" : "Paused"}
            {isLive(values.status) === isLive(start.status) && start.status && (
              <span className="text-gray-400"> · now {start.status}</span>
            )}
          </span>
        </div>
      );
    }
    if (f === "daily_budget" || f === "bid") {
      return (
        <>
          <input
            type="number"
            min={f === "bid" ? 0.01 : 1}
            step={f === "bid" ? 0.01 : 1}
            value={values[f]}
            onChange={(e) => set(f, e.target.value)}
            placeholder="Leave empty to keep it"
            className={inputCls}
          />
          <p className="mt-1 text-[11px] text-gray-500">
            In the ad account&apos;s own currency.
            {f === "daily_budget" && currentBudget && currentBudget !== "—" && <> Now: {currentBudget}</>}
          </p>
        </>
      );
    }
    if (f === "end_date") {
      return <input type="date" min={today()} value={values.end_date} onChange={(e) => set("end_date", e.target.value)} className={inputCls} />;
    }
    return <input value={values[f] ?? ""} maxLength={f === "name" ? 255 : undefined} onChange={(e) => set(f, e.target.value)} className={inputCls} />;
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start gap-3 border-b border-gray-200 px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Edit campaign on {networkLabel}</p>
          <p className="line-clamp-2 text-sm font-semibold text-gray-900">{campaign.project_title}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-lg p-1.5 text-gray-500 hover:bg-gray-100">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {notEditable && (
          <p className="flex items-start gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {notEditable}
          </p>
        )}
        {fields.map((f) => (
          <div key={f}>
            <p className="mb-1.5 text-xs font-semibold text-gray-700">
              {metricLabel(f)} <code className="ml-1 font-normal text-gray-400">{f}</code>
            </p>
            {control(f)}
          </div>
        ))}

        {confirmLive && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>“{values.name || campaign.project_title}” will go live on {networkLabel} and start spending its budget. Press “Yes, go live” to confirm.</p>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="flex-1 [overflow-wrap:anywhere]">{error}</p>
            {asksReconnect(error) && (
              <button
                type="button"
                onClick={() => reconnect(campaign.platform)}
                disabled={!!reconnecting}
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold hover:bg-red-100 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${reconnecting ? "animate-spin" : ""}`} /> Reconnect
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-5 py-3.5">
        <p className="text-xs text-gray-500">{changed.length ? `Will change: ${changed.map(metricLabel).join(", ")}` : "No changes yet"}</p>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!changed.length || saving}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${
              confirmLive ? "bg-amber-600" : "bg-[#003dda]"
            }`}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Saving…" : confirmLive ? "Yes, go live" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
