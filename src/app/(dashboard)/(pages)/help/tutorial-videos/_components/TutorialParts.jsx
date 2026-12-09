"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { getThumbnail } from "../_lib/tutorials";

// A YouTube thumbnail that drops to hqdefault, then to the black box behind it.
// YouTube answers a missing size with a 120x90 grey placeholder rather than an
// error, so a tiny image counts as missing too.
export function YoutubeThumb({ video, quality = "mqdefault", className = "" }) {
  const first = getThumbnail(video, quality);
  const fallback = getThumbnail(video, "hqdefault");
  // How many sources have failed for THIS video; a new video starts at 0.
  const [failed, setFailed] = useState({ for: first, count: 0 });
  const count = failed.for === first ? failed.count : 0;
  const sources = [...new Set([first, fallback].filter(Boolean))];
  const src = sources[count] || "";

  const next = () => setFailed({ for: first, count: count + 1 });

  if (!src) return null;
  return (
    <img
      src={src}
      alt={video?.title || ""}
      loading="lazy"
      onError={next}
      onLoad={(e) => {
        if (e.currentTarget.naturalWidth <= 120) next();
      }}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

export function PlayDot({ size = "w-10 h-10", icon = "w-4 h-4", className = "" }) {
  return (
    <div
      className={`${size} rounded-full bg-red-600 flex items-center justify-center text-white ${className}`}
    >
      <Play className={`${icon} ml-0.5`} fill="currentColor" />
    </div>
  );
}

export function FreeBadge({ large = false }) {
  return (
    <span
      className={`rounded bg-white/90 font-bold text-[#1f2937] ${
        large ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[10px]"
      }`}
    >
      FREE
    </span>
  );
}
