"use client";

/**
 * CopilotComposer — the box you type a task into.
 *
 * The Copilot home hero and a copilot's own conversation are the same control at
 * different widths, so they are the same component: attach, dictate, send, and
 * Enter-to-submit behave identically, and a fix to one is a fix to both. The
 * differences the two surfaces actually have — width, row count, and the extra
 * controls the chat screen puts beside the mic — are props.
 *
 * Enter submits, Shift+Enter opens a line. That is the convention every chat box
 * the user has ever met, and a task like "Every Friday, check…" is one line far
 * more often than it is two.
 *
 * @param {Object} props
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 * @param {(imageUrls: string[]) => void} props.onSubmit  Fired by Enter or the
 *   send button with the hosted links of any attached images. Only ever called
 *   with a non-empty value — the guard lives here so no caller has to repeat it.
 * @param {boolean} [props.allowAttachments=false]  Show the + (attach images) button.
 * @param {string} [props.placeholder]
 * @param {number} [props.rows=2]
 * @param {string} [props.className]           Width/margin from the caller.
 * @param {string} [props.sendLabel="Send task"]  Accessible name for send.
 * @param {React.Ref<HTMLTextAreaElement>} [props.inputRef] Ref to the textarea.
 */

import { useLayoutEffect, useRef, useState } from "react";
import { Plus, ArrowUp, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import useVoiceInput from "@/app/(components)/studio/useVoiceInput";
import VoiceMicButton from "@/app/(components)/studio/VoiceMicButton";

/** Pull a hosted URL out of the gallery upload response (field name varies). */
const uploadedUrl = (res) => {
  const pick = (o) => o?.image || o?.image_url || o?.url || o?.file_url || o?.path || null;
  return pick(res) || pick(res?.data) || null;
};

const MAX_ATTACHMENTS = 4;

// The textarea grows with what you type — `rows` is only its resting height —
// up to this many lines, then scrolls inside. A fixed one-line box hid
// everything but the line being typed, which made a long task unreadable.
const MAX_LINES = 8;
const LINE_HEIGHT = 20; // text-sm

export default function CopilotComposer({
  value,
  onChange,
  onSubmit,
  placeholder = "Give your Copilot a task to do...",
  rows = 2,
  className = "",
  // In flight — the /copilot home composer creates a copilot before it can send,
  // which is a round trip long enough to press the button twice.
  busy = false,
  sendLabel = "Send task",
  // Optional ref to the <textarea>, so a caller can focus it — the /copilot
  // home does after an idea card drops its task in.
  inputRef,
  // Show the + button for images. The copilot gets each picture as a hosted
  // link it can hand to its tools (a design, a post, an ad) — see onSubmit.
  allowAttachments = false,
}) {
  const { uploadMedia } = useAuth();
  // Each picture is uploaded the moment it's picked: { key, name, preview, url, uploading }.
  const [attachments, setAttachments] = useState([]);
  const fileRef = useRef(null);
  const uploading = attachments.some((a) => a.uploading);

  // Dictation appends to whatever is already typed (same engine as the studio composers).
  const voice = useVoiceInput({ onText: onChange });

  const submit = () => {
    if (busy || uploading || !value.trim()) return;
    // onSubmit receives the hosted image links; callers without attachments ignore it.
    onSubmit?.(attachments.filter((a) => a.url).map((a) => a.url));
    setAttachments([]);
  };

  const pickFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) {
      toast.error("Attach an image (PNG, JPG or WebP).");
      return;
    }
    const room = MAX_ATTACHMENTS - attachments.length;
    if (room <= 0) {
      toast.error(`Up to ${MAX_ATTACHMENTS} images per message.`);
      return;
    }
    for (const file of files.slice(0, room)) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`${file.name} is over 10 MB.`);
        continue;
      }
      const key = `${file.name}-${file.size}-${file.lastModified}`;
      const preview = URL.createObjectURL(file);
      setAttachments((prev) => [...prev, { key, name: file.name, preview, url: null, uploading: true }]);
      try {
        const url = uploadedUrl(await uploadMedia(file));
        if (!url) throw new Error("No link came back for that image.");
        setAttachments((prev) => prev.map((a) => (a.key === key ? { ...a, url, uploading: false } : a)));
      } catch (err) {
        setAttachments((prev) => prev.filter((a) => a.key !== key));
        toast.error(err?.message || `Couldn't upload ${file.name}.`);
      }
    }
  };

  // Measure through the caller's ref object when given one, else our own.
  const localRef = useRef(null);
  const ref = inputRef ?? localRef;

  // Fit the height to the text: reset to `auto` (the `rows` height) so it can
  // also shrink after a send, then take the content height up to the cap.
  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    const max = MAX_LINES * LINE_HEIGHT;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, max)}px`;
    ta.style.overflowY = ta.scrollHeight > max ? "auto" : "hidden";
  }, [value, rows, ref]);

  return (
    <div
      className={`bg-surface rounded-2xl border border-gray-200 shadow-sm p-4 ${className}`}
    >
      <textarea
        ref={ref}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        className="w-full resize-none bg-transparent text-sm leading-5 text-gray-900 placeholder-gray-400 focus:outline-none"
      />
      {attachments.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {attachments.map((a) => (
            <div
              key={a.key}
              className="relative h-14 w-14 overflow-hidden rounded-lg border border-gray-200 bg-gray-50"
              title={a.name}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.preview} alt={a.name} className="h-full w-full object-cover" />
              {a.uploading ? (
                <span className="absolute inset-0 flex items-center justify-center bg-white/60">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((x) => x.key !== a.key))}
                  aria-label={`Remove ${a.name}`}
                  className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between mt-2">
        {allowAttachments ? (
          <>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Attach images"
              title="Attach images"
              className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                pickFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1.5">
          <VoiceMicButton voice={voice} onToggle={() => voice.toggle(value)} size="sm" />
          {/* Dimmed rather than `disabled` while empty: the button keeps its
              place in the row and its label, and pressing it simply does
              nothing — a control that disappears mid-typing is worse than one
              that waits. */}
          <button
            onClick={submit}
            aria-label={sendLabel}
            aria-busy={busy || undefined}
            className={`p-2 rounded-lg bg-blue-50 text-blue-600 transition-colors cursor-pointer ${
              value.trim() && !busy ? "hover:bg-blue-100" : "opacity-50"
            }`}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
