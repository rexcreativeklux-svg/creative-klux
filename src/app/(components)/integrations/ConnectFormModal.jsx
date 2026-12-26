"use client";

import { useState } from "react";
import { X, Loader2, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { SOCIAL_PLATFORMS } from "@/(lib)/integrations/platforms";

/**
 * ConnectFormModal — connecting a network that has no sign-in window:
 * Bluesky (handle + app password), a Telegram channel (our bot posts to it) and
 * a Discord channel webhook. The fields, their labels and help text come from
 * GET integrations/catalogue, so the server decides what is asked for.
 *
 * The details are checked with the network before anything is saved; when
 * that fails the server's own words show here and the form stays open.
 *
 * Props (useIntegrationCatalogue().connectForm):
 *   { platformId, label, fields, error, submitting, onSubmit(values), onClose }
 */
export default function ConnectFormModal({
  platformId,
  label,
  fields = [],
  error,
  submitting = false,
  onSubmit,
  onClose,
}) {
  const [values, setValues] = useState({});
  const [shown, setShown] = useState({});
  const platform = SOCIAL_PLATFORMS.find((p) => p.id === platformId);
  const Icon = platform?.Icon;
  const missing = fields.some((f) => !String(values[f.key] || "").trim());

  const submit = (e) => {
    e.preventDefault();
    if (missing || submitting) return;
    onSubmit?.(
      Object.fromEntries(fields.map((f) => [f.key, String(values[f.key] || "").trim()])),
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)" }}
      role="dialog"
      aria-modal="true"
      aria-label={`Connect ${label}`}
    >
      <form onSubmit={submit} className="bg-surface rounded-2xl w-full max-w-sm shadow-xl overflow-hidden">
        <div className="px-5 pt-5 pb-4 border-b border-gray-100 flex items-start gap-3">
          {Icon && (
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: platform.iconBg }}
            >
              <Icon />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 text-sm">Connect {label}</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {platformId === "bluesky"
                ? "Sign in with an app password — your main password is never needed."
                : platformId === "telegram"
                  ? "Posts are sent to your channel by the Creative Klux bot."
                  : platformId === "discord"
                    ? "Posts go to the channel the webhook belongs to."
                    : "Enter the details to connect."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 flex items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {fields.map((f, i) => {
            const secret = f.type === "password";
            return (
              <label key={f.key} className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-gray-700">{f.label}</span>
                <span className="relative">
                  <input
                    autoFocus={i === 0}
                    type={secret && !shown[f.key] ? "password" : "text"}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={f.placeholder || ""}
                    value={values[f.key] || ""}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    className={`w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${secret ? "pr-9" : ""}`}
                  />
                  {secret && (
                    <button
                      type="button"
                      onClick={() => setShown((s) => ({ ...s, [f.key]: !s[f.key] }))}
                      aria-label={shown[f.key] ? "Hide" : "Show"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {shown[f.key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                </span>
                {f.help && <span className="text-[11px] leading-snug text-gray-500">{f.help}</span>}
              </label>
            );
          })}

          {error && (
            <p className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-700">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="px-5 pb-5 flex gap-2 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={missing || submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {submitting ? "Checking…" : "Connect"}
          </button>
        </div>
      </form>
    </div>
  );
}
