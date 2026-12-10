"use client";
// AdPreview.jsx

import React, { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  Send,
  Calendar,
  Download,
  MoreVertical,
  MoreHorizontal,
  CheckCircle2,
  ImageIcon,
  Check,
  ChevronLeft,
  Star,
} from "lucide-react";
// Shared, read-only renderer — same one the editor (/design/[id]) uses to paint,
// so this ad preview matches exactly what opens in the editor.
import { renderDesignToCanvas } from "@/(lib)/design/renderDesign";
import { fromScraiveElements } from "@/(lib)/design/scraiveCompat";
import CopySnippet from "@/app/(components)/creatives/CopySnippet";
// The chat's card menu and bulk bar, so these results act like the chat's.
import ChatDesignsBulkBar from "./ai-chat-page/ChatDesignsBulkBar";
import useDesignCardMenu from "./ai-chat-page/useDesignCardMenu";
import { saveTypeFor } from "./ai-chat-page/designActions";

/**
 * A variation with its canvas as an object. DesignCanvas tolerates a JSON
 * string wrapping { canvas, elements }, but the card menu's paint / save /
 * publish read `canvas` and `elements` directly.
 */
function withParsedCanvas(v) {
  if (typeof v?.canvas !== "string") return v;
  try {
    const design = JSON.parse(v.canvas);
    return {
      ...v,
      canvas: design?.canvas || design,
      elements: Array.isArray(v.elements) ? v.elements : design?.elements || [],
    };
  } catch {
    return v;
  }
}

/* ─── DesignCanvas (shared renderer) ───────────────────────── */
function DesignCanvas({ variation, scraive = variation?.source === "scraive" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !variation) return;

    // `canvas` is normally a parsed object beside a top-level `elements` array,
    // but tolerate a JSON STRING wrapping { canvas, elements } too.
    let design = variation.canvas;
    if (typeof design === "string") {
      try {
        design = JSON.parse(design);
      } catch {
        design = null;
      }
    }
    const canvasSpec = design?.canvas || design;
    // Scraive layouts (fetched templates, generated designs) take Scraive's
    // top-aligned text; anything already in our format stays centred.
    const elements = fromScraiveElements(
      Array.isArray(variation.elements)
        ? variation.elements
        : Array.isArray(design?.elements)
          ? design.elements
          : [],
      { text: scraive },
    );
    if (!canvasSpec) return;

    let cancelled = false;
    (async () => {
      try {
        const off = await renderDesignToCanvas({
          canvas: canvasSpec,
          elements,
        });
        if (cancelled || !canvasRef.current) return;
        const target = canvasRef.current;
        target.width = off.width;
        target.height = off.height;
        const ctx = target.getContext("2d");
        ctx.clearRect(0, 0, off.width, off.height);
        ctx.drawImage(off, 0, 0);
      } catch {
        /* leave blank if rendering fails */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [variation, scraive]);

  if (!variation) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: "100%",
        height: "auto",
        borderRadius: 6,
        display: "block",
      }}
    />
  );
}

/* ─── DesignResultPanel ─────────────────────────────────────── */
function DesignResultPanel({
  result,
  onBack,
  saveDesign,
  activeBrandId,
  showToast,
  creativeType = "ads",
}) {
  // The ticked designs (objects, as the bulk bar takes them).
  const [selected, setSelected] = useState([]);
  // Designs taken off the pane with the bulk bar's Delete. Nothing here is on
  // the server until it's saved, so removing is only hiding them.
  const [removedIds, setRemovedIds] = useState(() => new Set());
  // Read variations directly from result so progressive batches re-render
  const rawVariations = result?.variations;
  const arrived = rawVariations?.length || 0;
  const variations = useMemo(
    () =>
      (rawVariations || [])
        .filter((v) => !removedIds.has(v.id))
        .map(withParsedCanvas),
    [rawVariations, removedIds],
  );
  const expectedCount = Number.isFinite(result?.expectedCount)
    ? result.expectedCount
    : 0;
  const done = Boolean(result?.done);
  // Against what ARRIVED, not what's left after a delete — removing a card
  // mustn't bring a shimmer back in its place.
  const pendingCount = Math.max(0, expectedCount - arrived);
  const isLoadingMore = !done && pendingCount > 0;
  const [saving, setSaving] = useState(false);

  const { openMenu, openMenuId, editingId, overlays } = useDesignCardMenu({
    variations,
    saveDesign,
    activeBrandId,
    creativeType,
    logTag: "studio",
  });
  // "result" = the redesigned variations, "design" = the public-fetch
  // templates we sent to redesign. Every form puts those on result.payload,
  // and handleResult's append keeps payload, so they survive later batches.
  const [view, setView] = useState("result");
  const templates = Array.isArray(result?.payload?.templates)
    ? result.payload.templates
    : [];

  const isSelected = (id) => selected.some((s) => s.id === id);

  const toggleSelect = (v) =>
    setSelected((prev) =>
      prev.some((s) => s.id === v.id)
        ? prev.filter((s) => s.id !== v.id)
        : [...prev, v],
    );

  const allSelected =
    variations.length > 0 && selected.length === variations.length;
  const selectAll = () => setSelected(allSelected ? [] : variations);

  const removeDesigns = (ids) => {
    const gone = new Set(ids);
    setRemovedIds((prev) => new Set([...prev, ...gone]));
    setSelected((prev) => prev.filter((s) => !gone.has(s.id)));
  };

  // The bulk bar's Save. Locked while it runs — saveDesign paints every
  // design before uploading, so a second click would save them twice.
  const handleSave = async () => {
    if (saving || !selected.length) return;
    setSaving(true);
    try {
      const res = await saveDesign?.(
        activeBrandId,
        selected,
        saveTypeFor(creativeType),
      );
      if (res?.ok) {
        setSelected([]);
        showToast?.("Design(s) saved successfully ✓");
      } else showToast?.(res?.message || "Failed to save designs");
    } catch {
      showToast?.("Failed to save designs");
    } finally {
      setSaving(false);
    }
  };

  const scoreNum = (v) =>
    parseInt(String(v.copy?.performance_score ?? "").split("/")[0]) || 0;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        width: "100%",
      }}
    >
      {/* ── toolbar ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 14px",
          // Palette vars throughout this file: every surface here is styled
          // inline, so a `dark:` class is not an option and the hexes were
          // pinning the whole result panel to a light chrome.
          borderBottom: "1px solid var(--color-gray-200)",
          background: "var(--color-surface)",
          flexShrink: 0,
          zIndex: 10,
        }}
      >
        {/* left */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            className="hover:scale-95 transition-all duration-200"
            onClick={onBack}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              padding: "5px 10px",
              borderRadius: 8,
              border: "1px solid var(--color-gray-200)",
              background: "var(--color-gray-100)",
              fontSize: 12,
              fontWeight: 500,
              color: "var(--color-gray-600)",
              cursor: "pointer",
            }}
          >
            <ChevronLeft size={13} /> Back
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <div
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: isLoadingMore ? "#f59e0b" : "#22c55e",
                boxShadow: isLoadingMore
                  ? "0 0 0 3px rgba(245,158,11,0.18)"
                  : "0 0 0 3px rgba(34,197,94,0.18)",
              }}
            />
            <span style={{ fontSize: 11, fontWeight: 600, color: "var(--color-gray-600)" }}>
              {isLoadingMore
                ? `Generating ${variations.length} of ${expectedCount} designs…`
                : `${variations.length} design${variations.length === 1 ? "" : "s"} ready`}
            </span>
          </div>

          {/* Result / Design tabs — only when there were templates to compare
              against (create-design sends none). */}
          {templates.length > 0 && (
            <div
              style={{
                display: "flex",
                padding: 2,
                gap: 2,
                borderRadius: 8,
                background: "var(--color-gray-100)",
                border: "1px solid var(--color-gray-200)",
              }}
            >
              {[
                ["result", `Result (${variations.length})`],
                ["design", `Design (${templates.length})`],
              ].map(([id, label]) => {
                const active = view === id;
                return (
                  <button
                    key={id}
                    onClick={() => setView(id)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 6,
                      border: "none",
                      background: active ? "var(--color-surface)" : "transparent",
                      boxShadow: active ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
                      fontSize: 11,
                      fontWeight: active ? 600 : 500,
                      color: active
                        ? "var(--color-gray-900)"
                        : "var(--color-gray-500)",
                      cursor: "pointer",
                      transition: "background 0.15s, color 0.15s",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* right — selection actions only apply to the redesigned results */}
        <div
          style={{
            display: view === "result" ? "flex" : "none",
            alignItems: "center",
            gap: 6,
          }}
        >
          <button
            className="hover:scale-95 transition-all duration-200"
            onClick={selectAll}
            style={{
              padding: "5px 10px",
              borderRadius: 8,
              border: "1px solid var(--color-gray-200)",
              background: "var(--color-surface)",
              fontSize: 11,
              fontWeight: 500,
              color: "var(--color-gray-600)",
              cursor: "pointer",
            }}
          >
            {allSelected ? "Deselect All" : "Select All"}
          </button>
        </div>
      </div>

      {/* ── scrollable 3-col masonry ── */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: 12,
          columnCount: 3,
          columnGap: 10,
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(0,0,0,0.08) transparent",
        }}
      >
        {/* ── Design tab: the templates sent to redesign, view-only ── */}
        {view === "design" &&
          templates.map((tpl, i) => (
            <div
              key={tpl.id ?? `tpl-${i}`}
              style={{
                breakInside: "avoid",
                marginBottom: 10,
                borderRadius: 12,
                overflow: "hidden",
                border: "1.5px solid var(--color-gray-200)",
                background: "var(--color-surface)",
                boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "var(--color-page)",
                  padding: 8,
                }}
              >
                {/* public-fetch templates are Scraive layouts by definition */}
                <DesignCanvas variation={tpl} scraive />
              </div>
              <div
                style={{
                  padding: "8px 10px 10px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 6,
                }}
              >
                <p
                  title={tpl.name}
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "var(--color-gray-900)",
                    margin: 0,
                    flex: 1,
                    minWidth: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {tpl.name}
                </p>
                {(tpl.type_size || tpl.canvas?.width) && (
                  <span
                    style={{
                      fontSize: 8,
                      fontWeight: 600,
                      padding: "1px 6px",
                      borderRadius: 20,
                      background: "var(--color-gray-100)",
                      color: "var(--color-gray-500)",
                      flexShrink: 0,
                      fontFamily: "monospace",
                    }}
                  >
                    {tpl.type_size ||
                      `${tpl.canvas.width}x${tpl.canvas.height}`}
                  </span>
                )}
              </div>
            </div>
          ))}

        {view === "result" && variations.map((v) => {
          const picked = isSelected(v.id);
          const score = scoreNum(v);
          const scoreLabel =
            String(v.copy?.performance_score ?? "")
              .split("—")[1]
              ?.trim() || "";

          return (
            <div
              key={v.id}
              onClick={() => toggleSelect(v)}
              className="group"
              style={{
                breakInside: "avoid",
                marginBottom: 10,
                borderRadius: 12,
                overflow: "hidden",
                // The selected green stays literal — a state colour, legible
                // against either background.
                border: picked
                  ? "2px solid #22c55e"
                  : "1.5px solid var(--color-gray-200)",
                background: "var(--color-surface)",
                cursor: "pointer",
                position: "relative",
                boxShadow: picked
                  ? "0 0 0 3px rgba(34,197,94,0.14)"
                  : "0 1px 4px rgba(0,0,0,0.05)",
                transition: "border-color 0.15s, box-shadow 0.15s",
              }}
            >
              {/* ⋯ card actions — the chat's menu. Always shown below `lg`
                  (no hover on a phone), and kept on while its menu is open.
                  openMenu stops the click from toggling the selection. */}
              <button
                type="button"
                onClick={(e) => openMenu(v, e)}
                aria-label="Design actions"
                disabled={editingId === v.id}
                className={`absolute right-2 top-2 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-gray-700 shadow transition-opacity hover:text-blue-600 ${
                  openMenuId === v.id || editingId === v.id
                    ? "opacity-100"
                    : "opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                }`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {/* checkbox */}
              <div
                style={{
                  position: "absolute",
                  top: 8,
                  left: 8,
                  zIndex: 5,
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  background: picked ? "#22c55e" : "var(--color-surface)",
                  border: picked ? "none" : "1.5px solid var(--color-gray-300)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.12)",
                  transition: "all 0.15s",
                }}
              >
                {picked && <Check size={10} color="#fff" strokeWidth={3} />}
              </div>

              {/* canvas */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  // The mat the rendered design sits on — a step back from the
                  // card, so it takes the page token rather than a fixed grey.
                  background: "var(--color-page)",
                  padding: 8,
                }}
              >
                <DesignCanvas variation={v} maxWidth={220} maxHeight={180} />
              </div>

              {/* copy */}
              <div style={{ padding: "8px 10px 10px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 4,
                  }}
                >
                  <p
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: "var(--color-gray-900)",
                      margin: 0,
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {v.name}
                  </p>
                  <span
                    style={{
                      fontSize: 8,
                      fontWeight: 600,
                      padding: "1px 6px",
                      borderRadius: 20,
                      background: "var(--color-gray-100)",
                      color: "var(--color-gray-500)",
                      marginLeft: 4,
                      flexShrink: 0,
                    }}
                  >
                    {v.category}
                  </span>
                </div>

                {/* Title · two lines of description · hashtags */}
                <CopySnippet copy={v.copy} size={10} />

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 4,
                    marginTop: 4,
                  }}
                >
                  {v.copy?.cta && (
                    <span
                      style={{
                        fontSize: 8,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: 20,
                        // Inverse of the card rather than a fixed near-black,
                        // so the chip keeps its contrast in dark instead of
                        // sinking into the card. Same treatment as the chat
                        // page's CTA chip.
                        background: "var(--color-gray-900)",
                        color: "var(--color-surface)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {v.copy.cta}
                    </span>
                  )}
                  {score > 0 && (
                    <span
                      title={scoreLabel}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 2,
                        fontSize: 9,
                        fontWeight: 700,
                        color:
                          score >= 90
                            ? "#22c55e"
                            : score >= 75
                              ? "#f59e0b"
                              : "#94a3b8",
                        marginLeft: "auto",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <Star size={8} fill="currentColor" />
                      {score}/100
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* ── skeleton placeholders for designs still being generated ── */}
        {view === "result" &&
          isLoadingMore &&
          Array.from({ length: pendingCount }).map((_, i) => (
            <div
              key={`skeleton-${i}`}
              className="mb-2.5 overflow-hidden rounded-xl border border-gray-200 bg-surface"
              style={{ breakInside: "avoid" }}
            >
              {/* bg-page, not a fixed grey — mirrors the real card's canvas mat
                  above, so the skeleton doesn't flash a light block in dark. */}
              <div className="bg-page p-2">
                {/* image placeholder — left-to-right shimmer sweep */}
                <div className="relative w-full aspect-square overflow-hidden rounded-md bg-gray-300">
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.9)_50%,transparent_100%)] animate-[shimmer-slide_1.5s_ease-in-out_infinite]" />
                </div>
              </div>
              <div className="px-2.5 pb-2.5 pt-2">
                {/* text line placeholders */}
                <div className="relative mb-1.5 h-2.5 w-3/5 overflow-hidden rounded bg-gray-300">
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.9)_50%,transparent_100%)] animate-[shimmer-slide_1.5s_ease-in-out_infinite]" />
                </div>
                <div className="relative h-2 w-[90%] overflow-hidden rounded bg-gray-300">
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.9)_50%,transparent_100%)] animate-[shimmer-slide_1.5s_ease-in-out_infinite]" />
                </div>
              </div>
            </div>
          ))}
      </div>

      {/* ── bulk actions — the chat's bar (Save, Email to client, Save to
          Drive, Download, Save to gallery, Delete), while anything is ticked.
          Sticky, because the studio page scrolls this whole panel rather than
          the grid inside it. ── */}
      {view === "result" && selected.length > 0 && (
        <div
          style={{
            position: "sticky",
            bottom: 12,
            zIndex: 20,
            display: "flex",
            justifyContent: "center",
            padding: "0 12px 12px",
            pointerEvents: "none",
          }}
        >
          <div style={{ pointerEvents: "auto", maxWidth: "100%" }}>
            <ChatDesignsBulkBar
              selected={selected}
              all={variations}
              setSelected={setSelected}
              onSave={handleSave}
              saving={saving}
              onRemove={removeDesigns}
              running={isLoadingMore}
              removeFrom="these results"
            />
          </div>
        </div>
      )}

      {overlays}
    </div>
  );
}

/* ─── Main AdPreview ────────────────────────────────────────── */
const AdPreview = ({
  creative,
  category,
  formData,
  result,
  onBack,
  onOpenModal,
  saveDesign,
  activeBrandId,
  showToast,
  creativeType = "ads",
}) => {
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [menuOpen, setMenuOpen] = useState(null);
  const videoRefs = useRef({});

  const getAspectRatio = () => {
    const [w, h] = (formData.size || "1200x628").split("x").map(Number);
    return h ? w / h : 1200 / 628;
  };

  const toggleAsset = (id) =>
    setSelectedAsset((prev) => (prev === id ? null : id));

  const handleDownload = async (asset) => {
    try {
      const downloadUrl = asset.videoSrc || asset.src || asset.preview;
      if (!downloadUrl) return;
      const res = await fetch(downloadUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const ext =
        asset.type === "video" ||
        asset.videoSrc ||
        downloadUrl.toLowerCase().endsWith(".mp4")
          ? "mp4"
          : "png";
      a.href = url;
      a.download = `creative_${asset.id}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed:", err);
    }
  };

  const handleVideoHover = (assetId, entering) => {
    const video = videoRefs.current[assetId];
    if (!video) return;
    if (entering) {
      video.muted = true;
      video.play().catch(() => {});
    } else video.pause();
  };

  /* ── canvas design result (also shown during initial wait when expectedCount > 0) ── */
  const hasVariations =
    Array.isArray(result?.variations) && result.variations.length > 0;
  const hasPendingDesigns = (result?.expectedCount ?? 0) > 0 && !result?.done;
  if (hasVariations || hasPendingDesigns) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "var(--color-page)",
          borderRadius: 16,
          // clip, not hidden: hidden makes this a scroll container, and the
          // bulk bar's position: sticky would then never stick.
          overflow: "clip",
          border: "1px solid var(--color-gray-200)",
        }}
      >
        <DesignResultPanel
          result={result}
          onBack={onBack}
          saveDesign={saveDesign}
          activeBrandId={activeBrandId}
          showToast={showToast}
          creativeType={creativeType}
        />
      </div>
    );
  }

  /* ── image/video asset result ── */
  if (result?.assets?.length) {
    return (
      <div className="flex flex-col gap-4 border border-gray-200 rounded-lg p-3 overflow-y-auto">
        <div className="flex items-center justify-between shrink-0">
          <h2 className="text-sm font-bold text-gray-900">Generated Ads</h2>
          <button
            onClick={onBack}
            className="text-xs border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition text-gray-600"
          >
            ← Back
          </button>
        </div>

        <AnimatePresence>
          {selectedAsset !== null && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex gap-2 shrink-0"
            >
              {[
                {
                  label: "Create Ad",
                  icon: Send,
                  fn: () =>
                    onOpenModal?.("post", [
                      result.assets.find((a) => a.id === selectedAsset),
                    ]),
                },
                {
                  label: "Schedule",
                  icon: Calendar,
                  fn: () =>
                    onOpenModal?.("schedule", [
                      result.assets.find((a) => a.id === selectedAsset),
                    ]),
                },
                {
                  label: "Download",
                  icon: Download,
                  fn: () =>
                    handleDownload(
                      result.assets.find((a) => a.id === selectedAsset),
                    ),
                  dark: true,
                },
              ].map(({ label, icon: Icon, fn, dark }) => (
                <button
                  key={label}
                  onClick={fn}
                  className={`px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-1.5 transition ${dark ? "bg-gray-900 text-surface hover:bg-gray-700" : "border border-gray-200 text-gray-700 hover:bg-gray-50"}`}
                >
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="columns-3 gap-3 flex-1">
          {result.assets.map((asset) => {
            const isVideo =
              asset.type === "video" ||
              asset.src?.toLowerCase().endsWith(".mp4") ||
              asset.videoSrc ||
              asset.preview?.toLowerCase().endsWith(".mp4");
            return (
              <div
                key={asset.id}
                onClick={() => toggleAsset(asset.id)}
                onMouseEnter={() => isVideo && handleVideoHover(asset.id, true)}
                onMouseLeave={() =>
                  isVideo && handleVideoHover(asset.id, false)
                }
                className={`relative border rounded-xl overflow-hidden cursor-pointer transition duration-200 mb-3 break-inside-avoid group ${selectedAsset === asset.id ? "border-blue-600 ring-2 ring-blue-600 ring-offset-1" : "border-gray-200 hover:border-blue-400"}`}
              >
                {isVideo ? (
                  <video
                    ref={(el) => (videoRefs.current[asset.id] = el)}
                    src={asset.videoSrc || asset.src || asset.preview}
                    poster={asset.thumbnail || asset.preview}
                    className="w-full h-auto rounded-xl"
                    muted
                    loop
                    playsInline
                    preload="metadata"
                  />
                ) : (
                  <img
                    src={asset.preview || asset.src}
                    alt={asset.alt}
                    className="w-full h-auto rounded-xl"
                  />
                )}
                {isVideo && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <div className="bg-black/70 text-white text-xs px-4 py-1.5 rounded-full flex items-center gap-2">
                      <span className="text-lg">▶</span> Hover to Play
                    </div>
                  </div>
                )}
                <div className="absolute top-3 left-3">
                  <input
                    type="radio"
                    readOnly
                    checked={selectedAsset === asset.id}
                    className="w-4 h-4 text-blue-600 accent-blue-600"
                  />
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(menuOpen === asset.id ? null : asset.id);
                  }}
                  className="absolute top-3 right-3 bg-surface/90 rounded-full border border-gray-200 p-1.5 shadow-sm hover:bg-surface z-10"
                >
                  <MoreVertical className="w-3.5 h-3.5 text-gray-500" />
                </button>
                {menuOpen === asset.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-12 right-3 bg-surface border border-gray-200 rounded-xl shadow-lg z-20 min-w-[140px] py-1 text-sm"
                  >
                    {[
                      ["Post Now", () => onOpenModal?.("post", [asset])],
                      ["Schedule", () => onOpenModal?.("schedule", [asset])],
                      ["Download", () => handleDownload(asset)],
                    ].map(([label, fn]) => (
                      <button
                        key={label}
                        onClick={fn}
                        className="block w-full text-left px-4 py-2.5 text-gray-700 hover:bg-gray-50 transition"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {isVideo && asset.duration && (
                  <div className="absolute bottom-3 right-3 bg-black/70 text-white text-[10px] px-2 py-0.5 rounded font-mono">
                    {asset.duration}s
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* ── live preview (pre-generation) ── */
  const previewBg = formData.backgroundImage || null;
  return (
    <div className="bg-surface border border-gray-100 rounded-2xl p-6 shadow-sm flex flex-col gap-5">
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-gray-400" />
          <span className="text-sm font-semibold text-gray-700">
            Live Preview
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="text-[10px] font-semibold px-2.5 py-1 rounded-full text-white"
            style={{ background: creative.color }}
          >
            {category?.label || creative.label}
          </span>
          <span className="text-[10px] bg-gray-100 text-gray-500 px-2.5 py-1 rounded-full font-mono">
            {formData.size}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-center bg-page rounded-xl p-5 min-h-[280px]">
        <div
          className="relative w-full overflow-hidden rounded-xl shadow-lg"
          style={{ maxWidth: 400, aspectRatio: getAspectRatio() }}
        >
          {previewBg ? (
            <img
              src={previewBg}
              alt="preview bg"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${formData.primaryColor}33, ${formData.secondaryColor}44)`,
              }}
            >
              <ImageIcon className="w-12 h-12 text-gray-300" />
            </div>
          )}
          <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/20 to-transparent" />
          <div className="absolute top-3 left-3 bg-surface/90 text-[9px] font-mono text-gray-600 px-2 py-1 rounded-full">
            {formData.size}
          </div>
          <div className="absolute top-3 left-1/2 -translate-x-1/2">
            <span className="text-[9px] font-semibold tracking-widest text-white/70 uppercase">
              Sponsored
            </span>
          </div>
          {formData.logo && (
            <div className="absolute top-3 right-3 w-10 h-10 bg-surface rounded-xl p-1.5 shadow">
              <img
                src={formData.logo}
                alt="logo"
                className="w-full h-full object-contain"
              />
            </div>
          )}
          <div className="absolute bottom-0 left-0 right-0 p-4">
            {formData.brandName && (
              <h2
                className="text-xl font-bold leading-tight drop-shadow mb-1"
                style={{
                  color: formData.primaryColor,
                  fontFamily: formData.font || "inherit",
                }}
              >
                {formData.brandName}
              </h2>
            )}
            {formData.caption && (
              <p className="text-white text-xs leading-snug drop-shadow opacity-90 line-clamp-2">
                {formData.caption}
              </p>
            )}
            {formData.campaignGoal && (
              <div
                className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-bold"
                style={{ background: formData.primaryColor, color: "#fff" }}
              >
                {formData.campaignGoal}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 shrink-0">
        {[
          ["Format", formData.fileFormat || "—"],
          ["Audience", formData.audience || "—"],
          ["Goal", formData.campaignGoal?.split(" ")[0] || "—"],
        ].map(([label, value]) => (
          <div
            key={label}
            className="bg-gray-50 rounded-xl px-3 py-2.5 text-center"
          >
            <p className="text-[9px] text-gray-400 uppercase tracking-wider">
              {label}
            </p>
            <p className="text-xs font-semibold text-gray-700 mt-0.5 truncate">
              {value}
            </p>
          </div>
        ))}
      </div>

      <div
        className="rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2"
        style={{ background: `${creative.color}10`, color: creative.color }}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        Ready for {getPlatformLabel(formData.size)} ·{" "}
        {category?.label || "Image Ads"}
      </div>
    </div>
  );
};

const getPlatformLabel = (size) => {
  const map = {
    "1200x627": "LinkedIn",
    "1200x628": "Google",
    "1200x1200": "Google",
    "1080x1920": "TikTok / Meta Stories",
    "1080x1080": "Meta",
    "1080x1350": "Meta",
  };
  return map[size] || "all platforms";
};

export default AdPreview;
