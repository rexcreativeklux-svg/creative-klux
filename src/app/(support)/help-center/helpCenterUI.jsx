"use client";

/**
 * helpCenterUI
 * ────────────
 * The pieces all three Help Center screens share — the index, a category, and
 * an article — kept in one place so they cannot drift apart.
 */

import { Search } from "lucide-react";

/** The name to show for a category: the API name, else a neutral label. */
export const categoryLabel = (category) => category?.name || "Category";

/**
 * "8.3 months ago" — deliberately coarse, because these are article freshness
 * hints rather than timestamps. Returns "" for a missing date so callers can
 * render the label unconditionally.
 */
export const getMonthsAgo = (dateStr) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  const diffMonths = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
  return `${diffMonths.toFixed(1)} months ago`;
};

const ICON_COLORS = [
  "bg-blue-50 text-[#1447e6]",
  "bg-orange-50 text-orange-600",
  "bg-emerald-50 text-emerald-600",
  "bg-purple-50 text-purple-600",
  "bg-rose-50 text-rose-600",
];

/**
 * The tile shown for a category. The Woxelo API sends a Font Awesome class as
 * `icon`, but Creative Klux does not load Font Awesome — so an icon is used
 * only when it is an image URL, and the category's initials otherwise. The
 * colour is derived from the name, so a category keeps it on every screen.
 */
export function CategoryIcon({ name, icon }) {
  const idx = name?.charCodeAt(0) % ICON_COLORS.length || 0;
  const initials =
    name
      ?.split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?";
  const isImage = typeof icon === "string" && /^(https?:)?\/\//.test(icon);

  return (
    <div
      className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg text-base font-bold ${ICON_COLORS[idx]}`}
    >
      {isImage ? <img src={icon} alt="" className="h-7 w-7 object-contain" /> : initials}
    </div>
  );
}

/**
 * The article search field. Filters live as you type — the whole index is in
 * memory by the time this renders. Matches the search box on
 * /community-and-support, which hands its query over via ?q=.
 */
export function HelpSearchBar({ value, onChange, className = "" }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border border-gray-200 bg-surface px-4 py-3 transition-colors focus-within:border-blue-400 ${className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-gray-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search for an answer"
        aria-label="Search help articles"
        className="min-w-0 flex-1 bg-transparent text-sm text-gray-800 placeholder-gray-400 focus:outline-none"
      />
    </div>
  );
}

/** Shown in place of a list when the help center could not be loaded. */
export function HelpLoadError({ message }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
      {message}
    </div>
  );
}

/**
 * Article bodies are server-authored HTML. Strip anything that could run code
 * before it is rendered — scripts, frames, embeds, inline handlers and
 * javascript: links — so a bad article can never execute in the app.
 */
export function sanitizeArticleHtml(html) {
  if (!html || typeof window === "undefined") return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc
    .querySelectorAll("script, style, iframe, object, embed, link, meta, form")
    .forEach((el) => el.remove());
  doc.body.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith("on")) el.removeAttribute(attr.name);
      if ((name === "href" || name === "src") && value.startsWith("javascript:")) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return doc.body.innerHTML;
}
