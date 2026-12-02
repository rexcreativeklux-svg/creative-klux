"use client";

/**
 * ResultDetailsDrawer — one Magic Studio picture or clip, in the same right-hand
 * drawer Creative Studio opens for a design: preview, details, Publish /
 * Schedule / Download, then the copy the backend wrote for it.
 *
 * Its own panel rather than DesignDetailsPanel because a generation isn't a saved
 * design: there is no editor page for it, and no endpoint to favourite it, rename
 * it or edit its copy. What the two do share — DesignCopy, the Drawer, the
 * Publish button — is imported, so the copy reads the same in both places.
 *
 * Presentational: HistoryLattice owns the actions, which are the ones its ⋯ menu
 * already runs.
 */

import { useState } from "react";
import {
  CalendarClock,
  Check,
  Clock,
  Copy,
  Download,
  Loader2,
  Maximize2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DesignCopy from "@/app/(components)/creatives/DesignCopy";
import {
  DEFAULT_COLOR,
  TYPE_COLOR,
} from "@/app/(components)/creatives/DesignDetailsPanel";
import { PublishButton } from "@/app/(components)/composer/PublishFlow";
import Drawer from "@/app/(components)/ui/Drawer";
import { copyAsText, hasCopy } from "@/(lib)/designCopy";
import { toolById } from "./magicTools";

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : "—";
};

/**
 * @param {object} props
 * @param {object|null} props.item   The result shown. Keep passing it after
 *   `isOpen` goes false, so the panel isn't blank while it slides away.
 * @param {boolean} props.isOpen
 * @param {() => void} props.onClose
 * @param {() => void} props.onExpand  View the picture full screen.
 * @param {() => Promise<void>} props.onDownload
 * @param {(kind: "social"|"campaign") => void} [props.onPublish] Omitted when
 *   this result can't be published, which hides Publish and Schedule.
 * @param {() => void} [props.onDelete]
 */
export default function ResultDetailsDrawer({ item, isOpen, onClose, ...actions }) {
  return (
    // 80: over the collapsed app sidebar (up to 60), under what opens from here
    // — the composers (90), the delete confirmation (100), the lightbox (300).
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      side="right"
      label="Result details"
      zIndex={80}
      className="w-105"
    >
      {item && <Panel key={item.id} item={item} onClose={onClose} {...actions} />}
    </Drawer>
  );
}

function Panel({ item, onClose, onExpand, onDownload, onPublish, onDelete }) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const tool = toolById(item.tool);
  const color = TYPE_COLOR[item.type] || DEFAULT_COLOR;
  const prompt = item.prompt?.trim();

  const copyAll = () => {
    navigator.clipboard.writeText(copyAsText(item.copy));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const download = async () => {
    setDownloading(true);
    await onDownload();
    setDownloading(false);
  };

  return (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold capitalize ${color.bg} ${color.text} ${color.border}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${color.dot}`} />
          {item.type}
        </span>
        <div className="flex items-center gap-1">
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete result"
              className="ck-tap-pad flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-gray-200 text-gray-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="ck-tap-pad flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {item.type === "video" ? (
          <video
            src={item.videoSrc || item.url}
            poster={item.thumbnail || undefined}
            controls
            playsInline
            preload="metadata"
            className="block h-auto max-h-[60vh] w-full bg-black"
          />
        ) : (
          <button
            type="button"
            onClick={onExpand}
            aria-label="View full screen"
            className="group/preview relative block min-h-50 w-full cursor-zoom-in border-b border-gray-100 bg-gray-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.url}
              alt={prompt || "Generation"}
              className="block h-auto w-full"
            />
            <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover/preview:opacity-100 pointer-coarse:opacity-100">
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
          </button>
        )}

        <div className="flex flex-col gap-4 px-4 py-4">
          <div>
            <div className="flex items-start gap-2">
              <h2
                title={prompt}
                className="line-clamp-3 min-w-0 flex-1 break-words text-sm font-bold leading-snug text-gray-900"
              >
                {prompt || tool?.label || "Untitled result"}
              </h2>
              {prompt && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(prompt);
                    toast.success("Prompt copied");
                  }}
                  aria-label="Copy prompt"
                  title="Copy prompt"
                  className="shrink-0 cursor-pointer rounded-lg border border-gray-200 p-1.5 text-gray-400 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                >
                  <Copy className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1">
              <Clock className="h-3 w-3 text-gray-300" />
              <span className="text-[11px] text-gray-400">
                {formatDate(item.createdAt)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              ["Type", item.type],
              ["Tool", tool?.short || "—"],
              ["Ratio", item.raw?.meta?.ratio || "—"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-gray-100 bg-gray-50 px-2 py-2 text-center"
              >
                <p className="text-[9px] uppercase tracking-wider text-gray-400">
                  {label}
                </p>
                <p className="mt-0.5 truncate text-[10px] font-semibold capitalize text-gray-700">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            {onPublish && (
              <>
                <PublishButton
                  onSocial={() => onPublish("social")}
                  onCampaign={() => onPublish("campaign")}
                  className="flex w-full min-w-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-blue-700"
                />
                {/* Scheduling lives in the post composer's publish menu. */}
                <button
                  type="button"
                  onClick={() => onPublish("social")}
                  className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gray-100 py-2 text-xs font-semibold text-gray-800 transition-all hover:bg-gray-200 sm:gap-2"
                >
                  <CalendarClock className="h-3 w-3 shrink-0" /> Schedule
                </button>
              </>
            )}
            <button
              type="button"
              onClick={download}
              disabled={downloading}
              className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 py-2 text-xs font-semibold text-gray-800 transition-all hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60 sm:gap-2"
            >
              {downloading ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              ) : (
                <Download className="h-3 w-3 shrink-0" />
              )}
              {downloading ? "Downloading…" : "Download"}
            </button>
          </div>

          <DesignCopy copy={item.copy} />
        </div>
      </div>

      {hasCopy(item.copy) && (
        <div className="shrink-0 border-t border-gray-100 bg-surface px-4 pb-[calc(0.75rem+var(--ck-safe-b))] pt-3">
          <button
            type="button"
            onClick={copyAll}
            className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition-all ${
              copied
                ? "border-green-200 bg-green-50 text-green-600"
                : "border-gray-200 bg-gray-50 text-gray-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
            }`}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied!" : "Copy Text"}
          </button>
        </div>
      )}
    </>
  );
}
