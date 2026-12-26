"use client";

import React, { useRef, useState } from "react";
import { Plus, Square, ArrowUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import useVoiceInput from "@/app/(components)/studio/useVoiceInput";
import VoiceMicButton from "@/app/(components)/studio/VoiceMicButton";

const uploadedUrl = (res) => {
  const pick = (o) => o?.image || o?.image_url || o?.url || o?.file_url || o?.path || null;
  return pick(res) || pick(res?.data) || null;
};

/**
 * KluxComposer — the "Describe your idea" input. + attaches an image: it is
 * uploaded to the gallery and its link added to the request ("Use this image:
 * …"), which the assistant places in the design. Bottom-right shows Send when
 * there's text, the mic (dictation, same engine as the studio composers) when
 * idle, and Stop while the assistant is working. Enter sends, Shift+Enter
 * newlines.
 */
export default function KluxComposer({
  value,
  onChange,
  onSend,
  onStop,
  working,
}) {
  const hasText = value.trim().length > 0;
  const { uploadMedia } = useAuth();
  const voice = useVoiceInput({ onText: onChange });
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const attach = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Attach an image (PNG, JPG or WebP).");
      return;
    }
    setUploading(true);
    try {
      const url = uploadedUrl(await uploadMedia(file));
      if (!url) throw new Error("No link came back for that image.");
      onChange(`${value.trim()}${value.trim() ? "\n" : ""}Use this image: ${url}`);
      toast.success("Image attached");
    } catch (err) {
      toast.error(err?.message || "Couldn't attach that image.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#155dfc]/40 bg-surface p-3 focus-within:border-[#155dfc] focus-within:ring-2 focus-within:ring-[#155dfc]/15">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSend();
          }
        }}
        rows={2}
        placeholder="Describe your idea"
        // hide-scrollbar: a long prompt still scrolls with the caret/wheel, but
        // the chunky OS bar (with stepper arrows) no longer sits inside the
        // composer's rounded frame.
        className="w-full resize-none bg-transparent text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none hide-scrollbar"
      />
      <div className="mt-1 flex items-center justify-between">
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          title="Attach an image"
          className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 cursor-pointer disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-5 w-5" />}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            attach(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        {working ? (
          <button
            onClick={onStop}
            title="Stop"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-900 text-surface transition hover:bg-gray-700 cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : hasText ? (
          <button
            onClick={onSend}
            title="Send"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#155dfc] text-white transition hover:bg-blue-700 cursor-pointer"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        ) : (
          <VoiceMicButton voice={voice} onToggle={() => voice.toggle(value)} size="md" />
        )}
      </div>
    </div>
  );
}
