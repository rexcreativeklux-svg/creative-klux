"use client";

/**
 * "Your rules" (the settings as sentences), the Edit rules drawer, and the
 * fully-automatic confirmation.
 *
 * The drawer sends only the fields that changed. Ranges are the server's
 * (guide, Nov 30): pause 1.1–5× target, raise when under 0.3–0.95× target,
 * step 5–50%, check every 1–24 hours — the server still validates, and its
 * own 422 message is what the drawer shows.
 */

import { useEffect, useState } from "react";
import { CircleDollarSign, Clock, ListFilter, Loader2, Pause, Target, TrendingUp, X } from "lucide-react";
import { btn, btnLine, int, money, money0, sm, unitFor } from "./shared";

/** Shared currency of every account, or null when they differ (then numbers go bare). */
export const commonCurrency = (accounts = []) => {
  const set = new Set(accounts.map((a) => a.currency).filter(Boolean));
  return set.size === 1 ? [...set][0] : null;
};

export function RulesCard({ settings, currency, mixed, defaultTarget, targetCurrency, onEdit }) {
  const s = settings ?? {};
  const unit = unitFor(s.goal);
  const fmt0 = (v) => money0(v, currency);
  const own = mixed ? " (in that account's own currency)" : "";
  const target = s.target_cost
    ? money(s.target_cost, currency)
    : `your account average${defaultTarget != null ? ` (${money(defaultTarget, targetCurrency ?? currency)} now)` : ""}`;
  const win = s.win_multiplier != null ? Math.round((1 - Number(s.win_multiplier)) * 100) : null;
  const pm = s.pause_multiplier != null ? +Number(s.pause_multiplier).toFixed(2) : null;

  const rows = [
    [
      CircleDollarSign,
      s.daily_spend_limit ? (
        <>
          Spends up to <b className="text-gray-900">{fmt0(s.daily_spend_limit)} a day</b> in each ad account{own}.
        </>
      ) : (
        <>
          <b className="text-gray-900">No daily spend limit yet.</b> Set one to turn the autopilot on.
        </>
      ),
    ],
    [
      Target,
      <>
        Judges campaigns on <b className="text-gray-900">cost per {unit}</b>, against {target}.
      </>,
    ],
    [
      Pause,
      <>
        Pauses a campaign at <b className="text-gray-900">{pm ?? "—"}× the target</b>
        {s.min_spend != null && (
          <>
            , once it has spent {fmt0(s.min_spend)} and had {int(s.min_impressions)} views in 7 days
          </>
        )}
        .
      </>,
    ],
    [
      TrendingUp,
      <>
        Raises winners by <b className="text-gray-900">{s.scale_step_pct}%</b>
        {win != null && <> when they cost {win}% under the target</>}, at most once a day
        {s.max_budget_per_campaign ? <>, up to {fmt0(s.max_budget_per_campaign)}</> : null}.
      </>,
    ],
    [
      ListFilter,
      s.manage === "all" ? (
        <>
          Manages <b className="text-gray-900">every campaign</b> in your ad accounts.
        </>
      ) : (
        <>
          Manages <b className="text-gray-900">only campaigns made in Creativeklux</b>.
        </>
      ),
    ],
    [
      Clock,
      <>
        Checks every <b className="text-gray-900">{s.check_every_hours} hours</b>.
      </>,
    ],
  ];

  return (
    <section className="rounded-[18px] border border-gray-200 bg-surface p-5.5">
      <div className="mb-4 flex items-center justify-between gap-2.5">
        <h2 className="m-0 text-[16.5px] font-bold text-gray-900">Your rules</h2>
        <button type="button" onClick={onEdit} className={`${btnLine} ${sm}`}>
          Edit rules
        </button>
      </div>
      <ul className="m-0 list-none p-0">
        {rows.map(([Icon, text], i) => (
          <li key={i} className={`flex gap-3 text-[13.5px] leading-normal text-gray-700 ${i ? "border-t border-gray-100 py-3" : "pb-3"}`}>
            <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1447e6]" />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const GOALS = [
  ["clicks", "Cost per click", "For traffic to your site or shop."],
  ["results", "Cost per result", "Purchases, sign-ups or leads tracked by your pixel."],
  ["awareness", "Cost per 1,000 views", "For reach and brand awareness."],
];
const MANAGE = [
  ["creativeklux", "Only campaigns made in Creativeklux", "Campaigns you made elsewhere are left alone."],
  ["all", "Every campaign in my ad accounts", "Includes campaigns made in Ads Manager or by an agency."],
];

const FIELDS = [
  "daily_spend_limit",
  "goal",
  "target_cost",
  "scale_step_pct",
  "max_budget_per_campaign",
  "check_every_hours",
  "manage",
  "min_spend",
  "min_impressions",
  "pause_multiplier",
  "win_multiplier",
];
const NUMERIC = new Set(FIELDS.filter((f) => f !== "goal" && f !== "manage"));

const toForm = (s) => Object.fromEntries(FIELDS.map((f) => [f, s?.[f] == null ? "" : String(NUMERIC.has(f) ? +Number(s[f]).toFixed(4) : s[f])]));

export function RulesDrawer({ open, settings, currency, onClose, onSave }) {
  const [form, setForm] = useState(() => toForm(settings));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const [advanced, setAdvanced] = useState(false);

  // Fresh copy of the server's settings each time it opens.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setForm(toForm(settings));
      setErr(null);
    }
  }

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    // No "limit required" check here: the server only needs one to turn the
    // autopilot on, and says so itself (422) when it does.
    const patch = {};
    for (const f of FIELDS) {
      const v = form[f];
      const next = NUMERIC.has(f) ? (v === "" ? null : Number(v)) : v;
      const prev = settings?.[f] ?? null;
      const same = NUMERIC.has(f) ? (prev == null ? next == null : next != null && Math.abs(Number(prev) - next) < 1e-9) : prev === next;
      if (!same) patch[f] = next;
    }
    if (!Object.keys(patch).length) {
      onClose();
      return;
    }
    setSaving(true);
    setErr(null);
    const res = await onSave(patch, "Rules saved");
    setSaving(false);
    if (res === true) onClose();
    else setErr(res);
  };

  const sym = currency
    ? new Intl.NumberFormat(undefined, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value
    : null;
  const inp =
    "h-10.5 w-full rounded-[11px] border border-gray-200 bg-surface px-3 text-[14px] text-gray-900 outline-none focus:border-[#1447e6] focus:ring-3 focus:ring-[#dbe5ff]";
  const Money = ({ k, ...p }) => (
    <div className="relative">
      {sym && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[14px] font-semibold text-gray-500">{sym}</span>}
      <input type="number" value={form[k]} onChange={set(k)} className={inp} style={sym ? { paddingLeft: 14 + sym.length * 9 } : undefined} {...p} />
    </div>
  );
  const Opts = ({ k, list }) => (
    <div className="grid gap-2">
      {list.map(([v, b, s]) => (
        <label
          key={v}
          className={`flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] px-3.5 py-3 ${
            form[k] === v ? "border-[#1447e6] bg-[#eef3ff]" : "border-gray-200 bg-surface hover:border-[#c5d1f5]"
          }`}
        >
          <input type="radio" name={k} value={v} checked={form[k] === v} onChange={set(k)} className="mt-0.5 accent-[#1447e6]" />
          <div>
            <b className="block text-[13.5px] font-semibold text-gray-900">{b}</b>
            <span className="text-[12.5px] leading-snug text-gray-500">{s}</span>
          </div>
        </label>
      ))}
    </div>
  );
  const Field = ({ label, hint, children }) => (
    <div className="flex flex-col gap-1.75">
      <span className="text-[13px] font-semibold text-gray-900">{label}</span>
      {children}
      {hint && <span className="text-[12.5px] leading-[1.45] text-gray-500">{hint}</span>}
    </div>
  );

  // ⚠️ Mounted only while open. Parked off-screen with translate-x-full, the
  // fixed panel and its shadow stopped Chrome from capturing the page at all.
  if (!open) return null;

  return (
    <>
      <div onClick={onClose} className="fixed inset-0 z-90 bg-[rgba(11,20,48,.45)] animate-[ck-fade-in_.2s_ease]" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Autopilot rules"
        className="fixed top-0 right-0 bottom-0 z-100 flex w-[min(520px,100vw)] flex-col bg-surface shadow-[-20px_0_50px_rgba(11,20,48,.18)] animate-[ck-drawer-in_.28s_cubic-bezier(.2,.8,.2,1)]"
      >
        <div className="flex items-start gap-3 border-b border-gray-200 px-6 pt-5.5 pb-4">
          <div>
            <h3 className="m-0 text-[18px] font-extrabold text-gray-900">Autopilot rules</h3>
            <p className="mt-1 mb-0 text-[13px] text-gray-500">Amounts are in each ad account&apos;s own currency.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-auto flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-gray-200 text-gray-500 hover:text-gray-900"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
        {open && (
          <div className="flex flex-1 flex-col gap-4.5 overflow-y-auto px-6 py-5">
            {Field({
              label: "Daily spend limit for each ad account",
              hint: "Live campaigns in one ad account never add up to more than this per day.",
              children: Money({ k: "daily_spend_limit", min: 1, step: 1, autoFocus: true }),
            })}
            {Field({ label: "Judge campaigns on", children: Opts({ k: "goal", list: GOALS }) })}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {Field({
                label: "Target cost",
                hint: "Leave empty to compare with your account's own average.",
                children: Money({ k: "target_cost", min: 0.01, step: 0.01, placeholder: "Account average" }),
              })}
              {Field({
                label: "Raise winners by (%)",
                hint: "5–50% a step, at most once a day per campaign.",
                children: <input type="number" min={5} max={50} step={1} value={form.scale_step_pct} onChange={set("scale_step_pct")} className={inp} />,
              })}
              {Field({ label: "Most for one campaign", children: Money({ k: "max_budget_per_campaign", min: 1, step: 1, placeholder: "No cap" }) })}
              {Field({
                label: "Check every (hours)",
                hint: "1–24 hours.",
                children: <input type="number" min={1} max={24} step={1} value={form.check_every_hours} onChange={set("check_every_hours")} className={inp} />,
              })}
            </div>
            {Field({ label: "Which campaigns", children: Opts({ k: "manage", list: MANAGE }) })}

            <button
              type="button"
              onClick={() => setAdvanced((a) => !a)}
              className="self-start cursor-pointer text-[13px] font-semibold text-[#1447e6] hover:underline"
              aria-expanded={advanced}
            >
              {advanced ? "Hide" : "Show"} when it judges, pauses and raises
            </button>
            {advanced && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {Field({ label: "Judge after spending", hint: "In the last 7 days.", children: Money({ k: "min_spend", min: 0, step: 1 }) })}
                {Field({
                  label: "…and after this many views",
                  children: <input type="number" min={0} step={100} value={form.min_impressions} onChange={set("min_impressions")} className={inp} />,
                })}
                {Field({
                  label: "Pause when cost is above (× target)",
                  hint: "1.1–5×",
                  children: <input type="number" min={1.1} max={5} step={0.1} value={form.pause_multiplier} onChange={set("pause_multiplier")} className={inp} />,
                })}
                {Field({
                  label: "Raise when cost is below (× target)",
                  hint: "0.3–0.95×",
                  children: <input type="number" min={0.3} max={0.95} step={0.05} value={form.win_multiplier} onChange={set("win_multiplier")} className={inp} />,
                })}
              </div>
            )}
            {err && <div className="rounded-xl border border-[#fbd5d5] bg-[#fff5f5] px-3.5 py-2.5 text-[13px] text-[#b91c1c]">{err}</div>}
          </div>
        )}
        <div className="flex justify-end gap-2.5 border-t border-gray-200 px-6 py-4">
          <button type="button" onClick={onClose} className={btnLine}>
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={saving} className={btn}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save rules
          </button>
        </div>
      </aside>
    </>
  );
}

export function ConfirmAuto({ open, onCancel, onConfirm }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <>
      <div onClick={onCancel} className="fixed inset-0 z-90 bg-[rgba(11,20,48,.45)]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ap-auto-title"
        className="fixed top-1/2 left-1/2 z-110 w-[min(460px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-surface p-6 shadow-[0_30px_70px_rgba(11,20,48,.3)]"
      >
        <h3 id="ap-auto-title" className="mt-0 mb-2 text-[18px] font-extrabold text-gray-900">
          Turn on fully automatic?
        </h3>
        <p className="mt-0 mb-2.5 text-[13.5px] leading-[1.55] text-gray-700">The autopilot will make these changes without asking, after every check:</p>
        <ul className="mt-0 mb-4.5 pl-4.5 text-[13.5px] leading-[1.7] text-gray-700">
          <li>Pause campaigns that cost too much</li>
          <li>Raise budgets of campaigns beating your target</li>
          <li>Cut budgets when an ad account is over its limit</li>
        </ul>
        <p className="mt-0 mb-4.5 text-[13.5px] leading-[1.55] text-gray-700">
          It never goes above your daily limit, and you get a notification after each check. New creatives still wait for you.
        </p>
        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={onCancel} className={btnLine}>
            Keep approving
          </button>
          <button type="button" onClick={onConfirm} className={btn} autoFocus>
            Turn on
          </button>
        </div>
      </div>
    </>
  );
}
