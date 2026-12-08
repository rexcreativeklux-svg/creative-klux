"use client";

// app/(components)/content/EditPostDrawer.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Edit a live post (POST social/posts/edit, Dec 6 2026 doc).
//
//   · The fields are the post's own `editable` list from social/posts-full —
//     nothing is added or guessed per network. Labels are the backend's field
//     names.
//   · Each field starts from the post (title, text) or its `raw` values.
//   · Only the fields the user changed are sent; the server keeps the rest.
//   · A refusal (422) is shown exactly as the server wrote it, with a Reconnect
//     button when the message asks for one.

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, ExternalLink, ImageIcon, Info, Loader2, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import Drawer from "@/app/(components)/ui/Drawer";
import MediaPickerModal from "@/app/(components)/MediaPickerModal";
import { Toggle } from "@/app/(dashboard)/(pages)/copilot/[id]/_components/settings/settingsUi";
import useReconnect from "@/app/(components)/integrations/useReconnect";
import { asksReconnect, editPost, fetchProfiles } from "@/(lib)/socialApi";
import { metricLabel } from "@/(lib)/postMetrics";
import { useAuth } from "@/context/AuthContext";

// The control each field gets (the doc's "Field controls to use").
const BOOLEAN = ["made_for_kids", "embeddable", "comments_enabled"];
const LONG_TEXT = ["text", "description", "note"];
// Length limits the doc gives, per network — shown as a counter only; the
// server is what accepts or refuses.
const LIMITS = {
  youtube: { title: 100, description: 5000 },
  pinterest: { title: 100, description: 500 },
};

/** The value a field starts with, from the post or its `raw`. */
function initialValue(field, post) {
  const raw = post.raw || {};
  switch (field) {
    case "title":
      return post.title ?? "";
    case "text":
    case "description":
      return post.caption ?? "";
    case "link":
      // Pinterest's pin link is sent back in raw as `destination`.
      return raw.link ?? raw.destination ?? "";
    case "tags":
      return Array.isArray(raw.tags) ? raw.tags : [];
    case "publish_at":
      return raw.publish_at ?? "";
    case "thumbnail_url":
    case "playlist_id":
      return "";
    default:
      if (BOOLEAN.includes(field)) return typeof raw[field] === "boolean" ? raw[field] : null;
      return raw[field] ?? "";
  }
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** ISO / server date → the value a datetime-local input takes (local time). */
function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function TagInput({ values, onChange }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const parts = draft
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t && !values.includes(t));
    if (parts.length) onChange([...values, ...parts]);
    setDraft("");
  };
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-2 py-1.5 focus-within:border-[#003dda]">
      {values.map((t) => (
        <span key={t} className="flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-xs text-gray-800">
          {t}
          <button
            type="button"
            aria-label={`Remove ${t}`}
            onClick={() => onChange(values.filter((x) => x !== t))}
            className="cursor-pointer text-gray-400 hover:text-gray-700"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !draft && values.length) onChange(values.slice(0, -1));
        }}
        onBlur={add}
        placeholder={values.length ? "" : "Type a tag, press Enter"}
        className="min-w-24 flex-1 bg-transparent text-sm text-gray-800 outline-none"
      />
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-gray-200 bg-surface px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#003dda]";

/**
 * @param {object|null} props.post        A Social Content row (postsFullRow), or null when closed.
 * @param {object|null} props.capability  The network's social/capabilities entry.
 * @param {string}      props.networkLabel
 * @param {Function}    props.onClose
 * @param {Function}    props.onSaved     Called after a successful edit (reload fresh).
 */
export default function EditPostDrawer({ post, capability, networkLabel, onClose, onSaved }) {
  const isOpen = !!post;
  return (
    <Drawer isOpen={isOpen} onClose={onClose} side="right" label="Edit post" zIndex={100} className="w-[min(34rem,100vw)] max-w-full">
      {post && (
        <EditForm
          key={post.id}
          post={post}
          capability={capability}
          networkLabel={networkLabel}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Drawer>
  );
}

function EditForm({ post, capability, networkLabel, onClose, onSaved }) {
  const { activeBrandId, activeBrand } = useAuth();
  const { reconnect, reconnecting } = useReconnect();
  const fields = useMemo(() => post.editable || [], [post]);
  const start = useMemo(() => Object.fromEntries(fields.map((f) => [f, initialValue(f, post)])), [fields, post]);
  const [values, setValues] = useState(start);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [thumbPreview, setThumbPreview] = useState(null);

  // Pinterest boards come from the profile's extra.boards.
  const [boards, setBoards] = useState(null);
  useEffect(() => {
    if (!fields.includes("board_id")) return;
    let alive = true;
    fetchProfiles({ brandId: activeBrandId })
      .then((list) => {
        const p = (Array.isArray(list) ? list : []).find((x) => x.platform === post.platform);
        if (alive) setBoards(Array.isArray(p?.extra?.boards) ? p.extra.boards : []);
      })
      .catch(() => alive && setBoards([]));
    return () => {
      alive = false;
    };
  }, [fields, activeBrandId, post.platform]);

  const set = (field, value) => setValues((v) => ({ ...v, [field]: value }));
  const changes = Object.fromEntries(fields.filter((f) => !same(values[f], start[f])).map((f) => [f, values[f]]));
  const changed = Object.keys(changes);
  const limits = LIMITS[post.platform] || {};

  const save = async () => {
    if (!changed.length) return;
    setSaving(true);
    setError(null);
    try {
      const body = { ...changes };
      if (body.publish_at) body.publish_at = new Date(body.publish_at).toISOString();
      const res = await editPost({ platform: post.platform, postId: post.post_id, changes: body, brandId: activeBrandId });
      const done = Array.isArray(res?.changed) && res.changed.length ? res.changed : changed;
      toast.success(`Saved on ${networkLabel}: ${done.map(metricLabel).join(", ")}`);
      onSaved?.(res);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const minDateTime = toLocalInput(new Date().toISOString());

  const control = (field) => {
    const value = values[field];
    if (BOOLEAN.includes(field)) {
      return (
        <div className="flex items-center gap-3">
          <Toggle checked={!!value} onChange={(v) => set(field, v)} label={metricLabel(field)} />
          <span className="text-sm text-gray-600">{value === null ? "Not sent by the network" : value ? "On" : "Off"}</span>
        </div>
      );
    }
    if (field === "tags") return <TagInput values={value || []} onChange={(v) => set(field, v)} />;
    if (field === "privacy") {
      return (
        <select value={value || ""} onChange={(e) => set(field, e.target.value)} className={inputCls}>
          {!value && <option value="">—</option>}
          <option value="public">Public</option>
          <option value="unlisted">Unlisted</option>
          <option value="private">Private</option>
        </select>
      );
    }
    if (field === "publish_at") {
      return (
        <input
          type="datetime-local"
          min={minDateTime}
          value={toLocalInput(value)}
          onChange={(e) => set(field, e.target.value ? new Date(e.target.value).toISOString() : "")}
          className={inputCls}
        />
      );
    }
    if (field === "board_id") {
      if (boards === null) return <p className="text-sm text-gray-500">Loading boards…</p>;
      const known = boards.some((b) => String(b.id) === String(value));
      return (
        <select value={value || ""} onChange={(e) => set(field, e.target.value)} className={inputCls}>
          {!known && <option value={value || ""}>{value || "—"}</option>}
          {boards.map((b) => (
            <option key={b.id} value={String(b.id)}>
              {b.name}
            </option>
          ))}
        </select>
      );
    }
    if (field === "thumbnail_url") {
      const shown = thumbPreview || post.image_url;
      return (
        <div className="flex items-center gap-3">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="" className="h-16 w-28 rounded-lg border border-gray-200 object-cover" />
          ) : (
            <span className="flex h-16 w-28 items-center justify-center rounded-lg bg-gray-100">
              <ImageIcon className="h-5 w-5 text-gray-400" />
            </span>
          )}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              Choose from gallery
            </button>
            {value && (
              <button
                type="button"
                onClick={() => {
                  set(field, "");
                  setThumbPreview(null);
                }}
                className="cursor-pointer text-left text-xs text-gray-500 hover:text-gray-800"
              >
                Keep the current one
              </button>
            )}
          </div>
        </div>
      );
    }
    if (LONG_TEXT.includes(field)) {
      return (
        <textarea
          value={value ?? ""}
          onChange={(e) => set(field, e.target.value)}
          rows={field === "note" ? 3 : 7}
          className={`${inputCls} resize-y leading-relaxed`}
        />
      );
    }
    return <input value={value ?? ""} onChange={(e) => set(field, e.target.value)} className={inputCls} />;
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start gap-3 border-b border-gray-200 px-5 py-4">
        {post.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.image_url} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-gray-200 object-cover" />
        ) : (
          <span className="h-12 w-12 shrink-0 rounded-lg bg-gray-100" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Edit on {networkLabel}</p>
          <p className="line-clamp-2 text-sm font-semibold text-gray-900">{post.project_title || post.caption || post.post_id}</p>
          {post.permalink_url && (
            <a href={post.permalink_url} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#003dda] hover:underline">
              View on {networkLabel} <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-lg p-1.5 text-gray-500 hover:bg-gray-100">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {capability?.not_editable && (
          <p className="flex items-start gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {capability.not_editable}
          </p>
        )}

        {fields.map((field) => {
          const limit = limits[field];
          const len = typeof values[field] === "string" ? values[field].length : null;
          return (
            <div key={field}>
              <span className="mb-1.5 flex items-center justify-between text-xs font-semibold text-gray-700">
                <span>
                  {metricLabel(field)} <code className="ml-1 font-normal text-gray-400">{field}</code>
                </span>
                {limit && len !== null && (
                  <span className={len > limit ? "text-red-600" : "font-normal text-gray-400"}>
                    {len.toLocaleString()} / {limit.toLocaleString()}
                  </span>
                )}
              </span>
              {control(field)}
            </div>
          );
        })}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="flex-1 [overflow-wrap:anywhere]">{error}</p>
            {asksReconnect(error) && (
              <button
                type="button"
                onClick={() => reconnect(post.platform)}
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
        <p className="text-xs text-gray-500">
          {changed.length ? `Will change: ${changed.map(metricLabel).join(", ")}` : "No changes yet"}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!changed.length || saving}
            className="flex cursor-pointer items-center gap-2 rounded-lg bg-[#003dda] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      {/* Portalled: the drawer panel is transformed, which would trap a
          fixed-position modal inside it. */}
      {pickerOpen &&
        createPortal(
        <div className="relative z-[130]">
        <MediaPickerModal
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onCancel={() => setPickerOpen(false)}
          activeBrand={activeBrand}
          initialTab="library"
          maxSelectable={1}
          onApply={(images) => {
            setPickerOpen(false);
            const src = images?.[0]?.src || images?.[0]?.url;
            if (!src) return;
            // The server fetches the image, so it needs a public link — a
            // file uploaded in the picker only exists in this browser.
            if (!/^https?:\/\//i.test(src)) {
              toast.error("Pick an image from your gallery — the network needs a public image link.");
              return;
            }
            set("thumbnail_url", src);
            setThumbPreview(src);
          }}
        />
        </div>,
          document.body,
        )}
    </div>
  );
}
