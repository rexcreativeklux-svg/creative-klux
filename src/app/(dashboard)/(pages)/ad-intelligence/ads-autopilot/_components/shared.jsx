"use client";

/**
 * Ads autopilot — shared helpers.
 *
 * ⚠️ MONEY IS IN EACH AD ACCOUNT'S OWN CURRENCY. The live server has a Meta
 * account in NGN next to a Google account in USD, so nothing here assumes "$":
 * amounts are formatted with the account's `currency`, and a number without
 * one is shown bare rather than guessed at.
 */

import { AD_NETWORKS } from "@/app/(components)/content/socialPlatformScope";
import { Megaphone } from "lucide-react";

/** 1234.5 → "₦1,234.50" / "$1,234.50", or "1,234.50" without a currency. */
export function money(v, currency, digits = 2) {
  if (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) return "—";
  const n = Number(v);
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(n);
    } catch {
      /* an unknown code falls through to the bare number + code */
    }
  }
  const s = n.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return currency ? `${s} ${currency}` : s;
}
export const money0 = (v, currency) => money(v, currency, 0);
export const int = (v) => Number(v || 0).toLocaleString();

/** The unit the brand's goal is judged on. */
export const unitFor = (goal) =>
  ({ clicks: "click", results: "result", awareness: "1,000 views" })[goal] ?? "result";

/** Cost on the goal out of a set of 7-day numbers. */
export function costOf(goal, { spend = 0, clicks = 0, impressions = 0, conversions = 0 } = {}) {
  if (goal === "awareness") return impressions ? (spend / impressions) * 1000 : null;
  if (goal === "results") return conversions ? spend / conversions : null;
  return clicks ? spend / clicks : null;
}

/** The six verdicts the server sends, with the guide's label and colour. */
export const VERDICT = {
  scale_up: { label: "Raise budget", legend: "Getting more budget", color: "#34d399", chip: "bg-[#dcfce7] text-[#15803d]" },
  keep: { label: "On target", legend: "On target", color: "#6d8cff", chip: "bg-[#e0e7ff] text-[#3730a3]" },
  learning: { label: "Learning", legend: "Still learning", color: "#8792ad", chip: "bg-[#f1f5f9] text-[#475569]", striped: true },
  scale_down: { label: "Cut budget", legend: "Budget cut", color: "#fbbf24", chip: "bg-[#fef3c7] text-[#92400e]" },
  pause: { label: "Pause", legend: "Pause", color: "#f87171", chip: "bg-[#fee2e2] text-[#b91c1c]" },
  refresh: { label: "New creatives", legend: "Needs new creatives", color: "#b794ff", chip: "bg-[#efe9ff] text-[#6d28d9]" },
};
export const verdictOf = (v) =>
  VERDICT[v] ?? { label: v || "—", legend: v, color: "#8792ad", chip: "bg-[#f1f5f9] text-[#475569]" };

/** Status of a change in the history. */
export const STATUS = {
  applied: { label: "Done", chip: "bg-[#dcfce7] text-[#15803d]" },
  failed: { label: "Failed", chip: "bg-[#fee2e2] text-[#b91c1c]" },
  dismissed: { label: "Dismissed", chip: "bg-[#f1f5f9] text-[#64748b]" },
  suggested: { label: "Waiting", chip: "bg-[#eef3ff] text-[#1447e6]" },
};

export function Chip({ className = "", children }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-bold ${className}`}>
      {children}
    </span>
  );
}

/** The ad network's mark, from the app's own network list. */
export function PlatIcon({ platform, size = 18, onNavy = false }) {
  const n = AD_NETWORKS.find((x) => x.id === platform);
  const Icon = n?.Icon ?? Megaphone;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-md ${onNavy ? "bg-white" : "bg-surface border border-gray-200"}`}
      style={{ width: size + 4, height: size + 4 }}
      aria-hidden="true"
    >
      <Icon style={{ width: Math.round(size * 0.75), height: Math.round(size * 0.75), color: n?.color ?? "#64748b" }} />
    </span>
  );
}

export function timeAgo(iso) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const s = (Date.now() - t) / 1000;
  if (s < 0) {
    const m = Math.round(-s / 60);
    if (m < 60) return `in ${m} min`;
    const h = Math.round(m / 60);
    return h < 24 ? `in ${h} h` : new Date(t).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
  }
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function dayLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yest.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

export const btn =
  "inline-flex items-center justify-center gap-2 h-10.5 px-4 rounded-[11px] bg-[#1447e6] text-white text-[13.5px] font-semibold hover:bg-[#0f36b3] transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 h-10.5 px-4 rounded-[11px] bg-surface text-[#1447e6] border border-[#dbe5ff] text-[13.5px] font-semibold hover:bg-[#eef3ff] transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap";
export const btnLine =
  "inline-flex items-center justify-center gap-2 h-10.5 px-4 rounded-[11px] bg-surface text-gray-700 border border-gray-200 text-[13.5px] font-semibold hover:border-gray-300 hover:text-gray-900 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap";
export const xs = "h-7! px-2.5! text-[12px]! rounded-lg!";
export const sm = "h-8.5! px-3! text-[12.5px]! rounded-[9px]!";

export function Card({ children, className = "" }) {
  return <section className={`rounded-[18px] border border-gray-200 bg-surface p-5.5 ${className}`}>{children}</section>;
}

export function ErrorNote({ children, onRetry }) {
  return (
    <div className="rounded-[14px] border border-[#fbd5d5] bg-[#fff5f5] px-4 py-3 text-[13.5px] text-[#b91c1c]">
      {children}{" "}
      {onRetry && (
        <button type="button" onClick={onRetry} className="cursor-pointer font-semibold underline">
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="px-5 py-8.5 text-center text-[13.5px] text-gray-500">
      {title && <b className="mb-1 block text-[14.5px] text-gray-900">{title}</b>}
      {children}
    </div>
  );
}
