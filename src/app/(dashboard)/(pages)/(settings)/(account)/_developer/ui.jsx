"use client";

/**
 * Small pieces shared by Settings › API keys and Settings › Webhooks.
 * `_developer` is a private folder, so nothing here is a route.
 */

import { useEffect, useState } from "react";
import { AlertCircle, Check, Copy, ExternalLink, Loader2, X } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { toast } from "sonner";
import { API_DOCS_URL } from "@/(lib)/developerApi";

/** "3 minutes ago", or `empty` when the server sent nothing. */
export function ago(stamp, empty = "Never") {
  if (!stamp) return empty;
  const at = new Date(stamp);
  if (Number.isNaN(at.getTime())) return empty;
  // The server's clock can run a few seconds ahead of ours — never say "in …".
  const past = at.getTime() > Date.now() ? new Date() : at;
  return formatDistanceToNow(past, { addSuffix: true });
}

/** "Dec 14, 2026", or "—". */
export function day(stamp) {
  if (!stamp) return "—";
  const at = new Date(stamp);
  return Number.isNaN(at.getTime()) ? "—" : format(at, "MMM d, yyyy");
}

/** "Dec 14, 3:40 PM", or "—". */
export function moment(stamp) {
  if (!stamp) return "—";
  const at = new Date(stamp);
  return Number.isNaN(at.getTime()) ? "—" : format(at, "MMM d, h:mm a");
}

/** "3:40 PM" */
export function clock(stamp) {
  if (!stamp) return "";
  const at = new Date(stamp);
  return Number.isNaN(at.getTime()) ? "" : format(at, "h:mm a");
}

export async function copyText(value, what = "Copied") {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(what);
    return true;
  } catch {
    toast.error("Could not copy");
    return false;
  }
}

export function PageHeader({ Icon, title, sub, action }) {
  return (
    <div className="flex flex-wrap items-center gap-3.5">
      <div className="flex h-11.5 w-11.5 shrink-0 items-center justify-center rounded-[14px] bg-[#1447e6] text-white">
        <Icon className="h-5.5 w-5.5" />
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="m-0 text-[25px] font-extrabold tracking-tight text-gray-900">{title}</h1>
        <div className="mt-0.5 text-[13.5px] text-gray-500">{sub}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <DocsLink />
        {action}
      </div>
    </div>
  );
}

export function DocsLink({ href = API_DOCS_URL, children = "Read the API docs" }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
    >
      {children}
      <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

export function PrimaryButton({ children, busy, className = "", ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={busy || rest.disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1447e6] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0f3bbf] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function GhostButton({ children, busy, danger, className = "", ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={busy || rest.disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        danger
          ? "border-red-200 text-red-600 hover:bg-red-50"
          : "border-gray-200 text-gray-700 hover:bg-gray-100 hover:text-gray-900"
      } ${className}`}
    >
      {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function Switch({ checked, busy, onChange, label }) {
  return (
    <label className="relative inline-block h-6.5 w-11 shrink-0 cursor-pointer">
      <input
        type="checkbox"
        className="peer absolute inset-0 z-10 m-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
        checked={!!checked}
        disabled={busy}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
      />
      <i
        className={`absolute inset-0 rounded-full transition-colors ${checked ? "bg-[#1447e6]" : "bg-[#cfd6e4]"} ${
          busy ? "opacity-60" : ""
        } peer-focus-visible:ring-3 peer-focus-visible:ring-[#dbe5ff]`}
      />
      <i
        className={`absolute top-0.75 left-0.75 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-4.5" : ""
        }`}
      />
    </label>
  );
}

/** A read-only value with a Copy button — keys, secrets, the MCP URL. */
export function CopyField({ value, what = "Copied", mono = true }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <div className="flex items-center gap-2">
      <input
        readOnly
        value={value}
        onFocus={(e) => e.currentTarget.select()}
        className={`h-10.5 min-w-0 flex-1 rounded-[11px] border border-gray-200 bg-gray-50 px-3 text-[13px] text-gray-800 outline-none ${
          mono ? "font-mono" : ""
        }`}
      />
      <GhostButton onClick={async () => setCopied(await copyText(value, what))} className="h-10.5">
        {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
        {copied ? "Copied" : "Copy"}
      </GhostButton>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-[14px] border border-[#fbd5d5] bg-[#fff5f5] px-4 py-3">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" />
      <div className="text-[13.5px] text-[#b91c1c]">
        {message}{" "}
        {onRetry && (
          <button type="button" onClick={onRetry} className="cursor-pointer font-semibold underline">
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

export function FieldError({ message }) {
  if (!message) return null;
  return <p className="mt-1.5 text-[12.5px] text-[#dc2626]">{message}</p>;
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="h-6 w-6 animate-spin text-[#1447e6]" />
    </div>
  );
}

/**
 * A plain modal. `locked` keeps it open (no Esc, no backdrop, no ✕) — used on
 * the copy-once steps so a stray click can't throw away a key.
 */
export function Modal({ open, title, onClose, locked, children, wide }) {
  useEffect(() => {
    if (!open || locked) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, locked, onClose]);

  if (!open) return null;
  return (
    <div
      // Above the copilot settings sheet (z-215/216), which hosts the Developer panel.
      className="fixed inset-0 z-300 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (!locked && e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-2xl ${
          wide ? "max-w-2xl" : "max-w-md"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4">
          <h3 className="flex-1 text-[15px] font-bold text-gray-900">{title}</h3>
          {!locked && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ Icon, text, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[18px] border border-dashed border-gray-200 bg-surface px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eef3ff] text-[#1447e6]">
        <Icon className="h-5 w-5" />
      </div>
      <p className="max-w-md text-[13.5px] leading-relaxed text-gray-500">{text}</p>
      {action}
    </div>
  );
}

export const inputCls =
  "h-10.5 w-full rounded-[11px] border border-gray-200 bg-surface px-3 text-[14px] text-gray-900 outline-none focus:border-[#1447e6] focus:ring-3 focus:ring-[#dbe5ff]";
