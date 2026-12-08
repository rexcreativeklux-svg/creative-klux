"use client";

// app/(components)/integrations/ProfileDetails.jsx
// ─────────────────────────────────────────────────────────────────────────────
// One connected account's profile, exactly as GET social/profiles sent it
// (Dec 6 2026 doc). A value the network doesn't give is null and isn't drawn;
// `extra` shows whatever keys came back, under the backend's own names.
// `notice` (profile incomplete) and `error` (network failed) are shown in the
// server's words with a Reconnect button.

import { AlertTriangle, BadgeCheck, ExternalLink, Info, RefreshCw } from "lucide-react";
import { metricLabel } from "@/(lib)/postMetrics";

const isUrl = (v) => typeof v === "string" && /^https?:\/\//i.test(v);
const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v);

function showValue(v) {
  if (typeof v === "number") return v.toLocaleString();
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (isDate(v)) return new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  if (isUrl(v))
    return (
      <a href={v} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#155dfc] hover:underline">
        Open <ExternalLink className="h-3 w-3" />
      </a>
    );
  if (Array.isArray(v)) return v.every((x) => typeof x !== "object") ? v.join(", ") : `${v.length}`;
  return String(v);
}

const present = (v) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && !v.length);

function Stat({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[15px] font-bold tabular-nums text-gray-900">{showValue(value)}</p>
      <p className="truncate text-[11px] text-gray-500">{label}</p>
    </div>
  );
}

function ReconnectButton({ onReconnect, busy }) {
  return (
    <button
      type="button"
      onClick={onReconnect}
      disabled={busy}
      className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-current px-2.5 py-1 text-xs font-semibold hover:bg-white/60 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> {busy ? "Reconnecting…" : "Reconnect"}
    </button>
  );
}

/**
 * @param {object}   props.profile      A social/profiles entry (or {platform, name, error}).
 * @param {Function} props.onReconnect  Opens this network's connect flow.
 * @param {boolean}  props.reconnecting
 */
export default function ProfileDetails({ profile, onReconnect, reconnecting }) {
  if (!profile) return null;

  if (profile.error) {
    return (
      <div className="flex items-start gap-2 border-t border-gray-100 bg-red-50 px-5 py-3 text-xs text-red-700">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="flex-1 [overflow-wrap:anywhere]">{profile.error}</p>
        <ReconnectButton onReconnect={onReconnect} busy={reconnecting} />
      </div>
    );
  }

  const stats = ["followers", "following", "posts"].filter((k) => present(profile[k]));
  const extra = profile.extra && !Array.isArray(profile.extra) ? profile.extra : {};
  const boards = Array.isArray(extra.boards) ? extra.boards : null;
  const extraEntries = Object.entries(extra).filter(([k, v]) => k !== "boards" && k !== "banner" && present(v));

  return (
    <div className="border-t border-gray-100 px-5 py-4">
      <div className="flex items-start gap-3">
        {profile.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar} alt="" className="h-12 w-12 shrink-0 rounded-full border border-gray-200 object-cover" />
        ) : (
          <span className="h-12 w-12 shrink-0 rounded-full bg-gray-100" />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
            {profile.name || <span className="font-normal text-gray-400">No name returned</span>}
            {profile.verified === true && <BadgeCheck className="h-4 w-4 text-[#155dfc]" aria-label="Verified" />}
          </p>
          <p className="flex flex-wrap items-center gap-x-3 text-xs text-gray-500">
            {profile.username && <span>{profile.username}</span>}
            {profile.link && (
              <a href={profile.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#155dfc] hover:underline">
                View profile <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {profile.website && (
              <a href={profile.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#155dfc] hover:underline">
                Website <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </p>
          {profile.bio && <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-gray-600">{profile.bio}</p>}
        </div>
      </div>

      {(stats.length > 0 || extraEntries.length > 0) && (
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-gray-50 px-4 py-3 sm:grid-cols-4">
          {stats.map((k) => (
            <Stat key={k} label={metricLabel(k)} value={profile[k]} />
          ))}
          {extraEntries.map(([k, v]) => (
            <Stat key={k} label={metricLabel(k)} value={v} />
          ))}
        </div>
      )}

      {boards && boards.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">Boards</p>
          <div className="flex flex-wrap gap-1.5">
            {boards.map((b) => (
              <span key={b.id} className="rounded-md border border-gray-200 px-2 py-0.5 text-xs text-gray-700">
                {b.name}
                {b.pins != null && <span className="text-gray-400"> · {Number(b.pins).toLocaleString()} pins</span>}
                {b.privacy && <span className="text-gray-400"> · {b.privacy}</span>}
              </span>
            ))}
          </div>
        </div>
      )}

      {profile.notice && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Info className="h-4 w-4 shrink-0" />
          <p className="flex-1">{profile.notice}</p>
          <ReconnectButton onReconnect={onReconnect} busy={reconnecting} />
        </div>
      )}

      {profile.synced_at && (
        <p className="mt-2 text-[11px] text-gray-400">
          Updated {new Date(profile.synced_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
        </p>
      )}
    </div>
  );
}
