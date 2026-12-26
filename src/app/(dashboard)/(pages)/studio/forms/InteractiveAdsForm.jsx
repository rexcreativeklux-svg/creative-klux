"use client";
// forms/InteractiveAdsForm.jsx
//
// Ads Creative › Interactive and Ads Creative › Playable.
// The user picks a format, fills the words, adds pictures (from the gallery,
// an upload or the image AI), watches it play in the preview, then downloads
// the file for the network they're running it on. Built in the browser — see
// (lib)/creative/interactiveAds.js for the templates and each network's rules.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Info,
  CloudUpload,
  MousePointerClick,
  Gamepad2,
} from "lucide-react";
import MediaPickerModal from "@/app/(components)/MediaPickerModal";
import OptionChip from "./OptionChip";
import { useAuth } from "@/context/AuthContext";
import { generateImage } from "@/(lib)/aiImageTools";
import { generate3D } from "@/app/design/[id]/_components/panels/magic/generateGraphics";
import { saveToDrive } from "@/(lib)/driveApi";
import {
  TEMPLATES,
  SIZES,
  TARGETS,
  PLAYABLE_FRAME,
  templateById,
  targetById,
  missingFor,
  buildPreviewHtml,
  buildAdPackage,
  formatBytes,
} from "@/(lib)/creative/interactiveAds";

const BLUE = { border: "border-blue-600", bg: "bg-blue-600", bgLight: "bg-blue-50", textDark: "text-blue-700" };

const DEFAULT_COPY = {
  interactive: {
    carousel: { headline: "See what's new", body: "Made for the way you work.", cta: "Shop now" },
    reveal: { headline: "Your offer is waiting", body: "20% off your first order", cta: "Claim offer" },
    beforeafter: { headline: "See the difference", body: "Real results in days, not months.", cta: "Get started" },
  },
  playable: {
    scratch: { headline: "Scratch to win", body: "You won 20% off!", cta: "Claim my reward" },
    catch: { headline: "Catch as many as you can", body: "Nice! Your reward is ready.", cta: "Get the app" },
  },
};

const ratioFor = (kind, tpl, size) => {
  if (kind === "playable") return "1:1";
  const r = size.h / size.w;
  if (r >= 1.6) return "9:16";
  if (r >= 1.2) return "4:5";
  return "1:1";
};

const Label = ({ children, hint }) => (
  <div className="flex items-baseline justify-between mb-1.5">
    <p className="text-xs font-semibold text-gray-700">{children}</p>
    {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
  </div>
);

const inputCls =
  "w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function InteractiveAdsForm({ categoryId, activeBrand, showToast }) {
  const kind = categoryId === "playable" ? "playable" : "interactive";
  const { uploadMedia } = useAuth();

  const [templateId, setTemplateId] = useState(TEMPLATES[kind][0].id);
  const tpl = templateById(kind, templateId);
  const [sizeId, setSizeId] = useState(SIZES[0].id);
  const size = SIZES.find((s) => s.id === sizeId) || SIZES[0];
  const [targetId, setTargetId] = useState(TARGETS[kind][0].id);
  const target = targetById(kind, targetId);

  // url / primary / accent stay null until the user changes them, so the
  // brand's own values (which can load after this form) are used meanwhile.
  const [edits, setFields] = useState(() => ({
    ...DEFAULT_COPY[kind][TEMPLATES[kind][0].id],
    url: null,
    primary: null,
    accent: null,
  }));
  const fields = useMemo(
    () => ({
      ...edits,
      url: edits.url ?? (activeBrand?.url || activeBrand?.website || activeBrand?.source_url || ""),
      primary: edits.primary ?? (activeBrand?.primary_color || "#1447e6"),
      accent: edits.accent ?? (activeBrand?.secondary_color || "#fde047"),
    }),
    [edits, activeBrand],
  );
  const [useLogo, setUseLogo] = useState(true);
  const [cards, setCards] = useState(() =>
    Array.from({ length: Math.max(tpl.cards.min, kind === "interactive" && tpl.id === "carousel" ? 3 : tpl.cards.min) }, () => ({
      image: "",
      title: "",
      prompt: "",
    })),
  );

  const [pickerFor, setPickerFor] = useState(null);
  const [aiBusy, setAiBusy] = useState({});
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState(null);

  const toast = (msg) => (showToast ? showToast(msg) : undefined);
  const logo = useLogo ? activeBrand?.logo || "" : "";

  const chooseTemplate = (id) => {
    const next = templateById(kind, id);
    setTemplateId(id);
    setFields((f) => ({ ...f, ...DEFAULT_COPY[kind][id] }));
    setCards((prev) => {
      const want = id === "carousel" ? Math.max(3, Math.min(prev.length, next.cards.max)) : next.cards.min;
      return Array.from({ length: want }, (_, i) => prev[i] || { image: "", title: "", prompt: "" });
    });
    if (kind === "interactive" && !next.amp && targetId === "google_amp") setTargetId("google_html5");
    setLastExport(null);
  };

  const spec = useMemo(
    () => ({ kind, templateId: tpl.id, sizeId, fields, cards, logo }),
    [kind, tpl.id, sizeId, fields, cards, logo],
  );
  const missing = missingFor(spec);
  const needsPictures = missing.some((m) => m.includes("picture"));

  // Rebuild the preview shortly after the user stops typing.
  const timer = useRef(null);
  useEffect(() => {
    clearTimeout(timer.current);
    if (missingFor(spec).some((m) => m.includes("picture"))) return undefined;
    timer.current = setTimeout(async () => {
      setPreviewBusy(true);
      try {
        setPreviewHtml(await buildPreviewHtml(spec));
      } catch (e) {
        toast(e?.message || "The preview couldn't be built.");
      } finally {
        setPreviewBusy(false);
      }
    }, 500);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec]);

  const setCard = (i, patch) => setCards((prev) => prev.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const generateFor = async (i) => {
    const words = (cards[i].prompt || "").trim() || `${fields.headline}. ${activeBrand?.name || ""} ${activeBrand?.description || ""}`.trim();
    if (!words) return toast("Describe the picture first.");
    setAiBusy((b) => ({ ...b, [i]: true }));
    try {
      let url;
      if (tpl.square) {
        const made = await generate3D({ prompt: words, count: 1, uploadMedia });
        url = made?.[0]?.url;
      } else {
        url = await generateImage(
          `${words}. Professional advertising photo, real American people where people appear, rich detail, no text in the image.`,
          ratioFor(kind, tpl, size),
        );
      }
      if (url) setCard(i, { image: url });
    } catch (e) {
      toast(e?.message || "The picture couldn't be made.");
    } finally {
      setAiBusy((b) => ({ ...b, [i]: false }));
    }
  };

  const onPicked = (images, media) => {
    const item = images?.[0] || (media?.[0] ? { src: media[0] } : null);
    const src = item?.src || item?.url || item?.image;
    if (pickerFor != null && src) setCard(pickerFor, { image: src });
    setPickerFor(null);
  };

  const build = async () => {
    if (missing.length) return toast(`Add ${missing.join(", ")} first.`);
    setExporting(true);
    try {
      const pkg = await buildAdPackage(spec, target.id);
      setLastExport(pkg);
      return pkg;
    } catch (e) {
      toast(e?.message || "The file couldn't be built.");
      return null;
    } finally {
      setExporting(false);
    }
  };

  const download = async () => {
    const pkg = await build();
    if (!pkg) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(pkg.blob);
    a.download = pkg.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    if (!pkg.fits) toast(`This file is ${formatBytes(pkg.bytes)} — over the ${formatBytes(pkg.limit)} limit. Use fewer or simpler pictures.`);
  };

  const toDrive = async () => {
    const pkg = await build();
    if (pkg) await saveToDrive([{ name: pkg.fileName, load: async () => pkg.blob }]);
  };

  const frame = kind === "playable" ? PLAYABLE_FRAME : size;
  const scale = Math.min(1, 360 / frame.w, 560 / frame.h);
  const targets = TARGETS[kind].filter((t) => kind !== "interactive" || t.id !== "google_amp" || tpl.amp);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_400px] gap-6 pb-6">
      {/* ── left: the form ── */}
      <div className="flex flex-col gap-5 min-w-0">
        <div className="flex items-start gap-2.5 rounded-xl bg-blue-50 border border-blue-100 px-3.5 py-3 text-[13px] text-blue-900">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-600" />
          {kind === "playable" ? (
            <p>
              Playable ads are mini-games that end with your button. Meta, Google, TikTok and the app networks only run
              them in <b>app install</b> campaigns. To advertise a website or shop, use Interactive instead.
            </p>
          ) : (
            <p>
              Interactive ads are display ads people can swipe, tap or drag. New Google Ads accounts should download the{" "}
              <b>AMPHTML</b> version. Google only accepts plain HTML5 from accounts over 90 days old with more than
              $9,000 lifetime spend.
            </p>
          )}
        </div>

        <section>
          <Label>Format</Label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {TEMPLATES[kind].map((t) => {
              const on = t.id === tpl.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => chooseTemplate(t.id)}
                  className={`text-left rounded-xl border-2 px-3.5 py-3 transition-all cursor-pointer ${
                    on ? "border-blue-600 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {kind === "playable" ? (
                      <Gamepad2 className={`w-4 h-4 ${on ? "text-blue-600" : "text-gray-400"}`} />
                    ) : (
                      <MousePointerClick className={`w-4 h-4 ${on ? "text-blue-600" : "text-gray-400"}`} />
                    )}
                    <span className={`text-sm font-semibold ${on ? "text-blue-700" : "text-gray-800"}`}>{t.label}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 leading-snug">{t.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {kind === "interactive" && (
          <section>
            <Label>Size</Label>
            <div className="flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <OptionChip key={s.id} label={s.label} active={s.id === sizeId} onClick={() => setSizeId(s.id)} theme={BLUE} />
              ))}
            </div>
          </section>
        )}

        <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="md:col-span-2">
            <Label hint={`${(fields.headline || "").length}/40`}>Headline</Label>
            <input
              className={inputCls}
              maxLength={40}
              value={fields.headline}
              onChange={(e) => setFields({ ...edits, headline: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <Label hint={`${(fields.body || "").length}/70`}>
              {tpl.id === "reveal" ? "Offer people uncover" : tpl.id === "scratch" ? "Prize text" : tpl.id === "catch" ? "End screen message" : "Supporting line"}
            </Label>
            <input
              className={inputCls}
              maxLength={70}
              value={fields.body}
              onChange={(e) => setFields({ ...edits, body: e.target.value })}
            />
          </div>
          <div>
            <Label>Button text</Label>
            <input
              className={inputCls}
              maxLength={20}
              value={fields.cta}
              onChange={(e) => setFields({ ...edits, cta: e.target.value })}
            />
          </div>
          <div>
            <Label>{kind === "playable" ? "App store link" : "Landing page link"}</Label>
            <input
              className={inputCls}
              placeholder="https://"
              value={fields.url}
              onChange={(e) => setFields({ ...edits, url: e.target.value })}
            />
          </div>
          <div className="flex items-center gap-4 md:col-span-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-gray-700">
              Button colour
              <input
                type="color"
                value={fields.primary}
                onChange={(e) => setFields({ ...edits, primary: e.target.value })}
                className="w-8 h-8 rounded-lg border border-gray-200 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-gray-700">
              Accent
              <input
                type="color"
                value={fields.accent}
                onChange={(e) => setFields({ ...edits, accent: e.target.value })}
                className="w-8 h-8 rounded-lg border border-gray-200 cursor-pointer"
              />
            </label>
            {activeBrand?.logo && (
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                <input type="checkbox" checked={useLogo} onChange={(e) => setUseLogo(e.target.checked)} />
                Show brand logo
              </label>
            )}
          </div>
        </section>

        <section>
          <Label hint={tpl.cards.max > 1 && tpl.cards.min !== tpl.cards.max ? `${cards.length} of ${tpl.cards.max}` : null}>
            Pictures
          </Label>
          <div className="flex flex-col gap-3">
            {cards.map((c, i) => (
              <div key={i} className="flex gap-3 rounded-2xl border border-gray-200 bg-white p-3">
                <button
                  type="button"
                  onClick={() => setPickerFor(i)}
                  className="relative w-24 h-24 shrink-0 rounded-xl overflow-hidden border border-dashed border-gray-300 bg-gray-50 flex items-center justify-center hover:border-blue-400 cursor-pointer"
                  title="Choose from gallery or upload"
                >
                  {c.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={/^https?:/i.test(c.image) ? `/api/proxy-image?url=${encodeURIComponent(c.image)}` : c.image}
                      alt=""
                      className={`w-full h-full ${tpl.square ? "object-contain" : "object-cover"}`}
                    />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-gray-400" />
                  )}
                  {aiBusy[i] && (
                    <span className="absolute inset-0 bg-white/80 flex items-center justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                    </span>
                  )}
                </button>
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-700">{tpl.cards.label(i)}</p>
                    {cards.length > tpl.cards.min && (
                      <button
                        type="button"
                        onClick={() => setCards((prev) => prev.filter((_, j) => j !== i))}
                        className="text-gray-400 hover:text-red-500 cursor-pointer"
                        aria-label="Remove card"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {tpl.cards.title && (
                    <input
                      className={inputCls}
                      maxLength={40}
                      placeholder={`Card headline (defaults to "${fields.headline}")`}
                      value={c.title}
                      onChange={(e) => setCard(i, { title: e.target.value })}
                    />
                  )}
                  <div className="flex gap-2">
                    <input
                      className={inputCls}
                      placeholder={tpl.square ? "Describe your product, e.g. red running shoe" : "Describe a picture for the AI to make"}
                      value={c.prompt}
                      onChange={(e) => setCard(i, { prompt: e.target.value })}
                      onKeyDown={(e) => e.key === "Enter" && generateFor(i)}
                    />
                    <button
                      type="button"
                      disabled={!!aiBusy[i]}
                      onClick={() => generateFor(i)}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-gray-900 text-white text-xs font-semibold px-3 py-2 hover:bg-gray-800 disabled:opacity-60 cursor-pointer"
                    >
                      {aiBusy[i] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      Generate
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {cards.length < tpl.cards.max && (
              <button
                type="button"
                onClick={() => setCards((prev) => [...prev, { image: "", title: "", prompt: "" }])}
                className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add card
              </button>
            )}
          </div>
        </section>
      </div>

      {/* ── right: preview + export ── */}
      <aside className="flex flex-col gap-4 xl:sticky xl:top-0 self-start w-full">
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-gray-800">Preview</p>
            <button
              type="button"
              onClick={() => setPreviewKey((k) => k + 1)}
              className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Replay
            </button>
          </div>
          <div className="flex justify-center">
            <div
              className="relative bg-white rounded-xl overflow-hidden shadow-sm border border-gray-200"
              style={{ width: frame.w * scale, height: frame.h * scale }}
            >
              {previewHtml && !needsPictures ? (
                <iframe
                  key={previewKey}
                  title="Ad preview"
                  srcDoc={previewHtml}
                  sandbox="allow-scripts allow-popups"
                  style={{
                    width: frame.w,
                    height: frame.h,
                    border: 0,
                    transform: `scale(${scale})`,
                    transformOrigin: "0 0",
                  }}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-gray-400 text-sm">
                  <ImagePlus className="w-7 h-7 mb-2" />
                  Add {missing.find((m) => m.includes("picture")) || "pictures"} to see your ad play.
                </div>
              )}
              {previewBusy && (
                <span className="absolute top-2 right-2">
                  <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                </span>
              )}
            </div>
          </div>
          <p className="text-[11px] text-gray-400 text-center mt-2">
            {kind === "playable" ? "Plays full screen on phones." : `${size.w} × ${size.h}`} Try it — it&apos;s live.
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 flex flex-col gap-3">
          <div>
            <Label>Where will it run?</Label>
            <select className={inputCls} value={target.id} onChange={(e) => { setTargetId(e.target.value); setLastExport(null); }}>
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1.5 leading-snug">
              {target.note}
              {target.limit ? ` Size limit ${formatBytes(target.limit)}.` : ""}
            </p>
            {kind === "interactive" && !tpl.amp && (
              <p className="text-xs text-amber-700 mt-1.5 leading-snug">
                The before/after slider needs HTML5, so it isn&apos;t available as AMPHTML.
              </p>
            )}
          </div>

          {lastExport && (
            <p className={`text-xs ${lastExport.fits ? "text-emerald-700" : "text-red-600"}`}>
              {lastExport.fileName} · {formatBytes(lastExport.bytes)}
              {lastExport.limit ? (lastExport.fits ? " — within the limit" : ` — over the ${formatBytes(lastExport.limit)} limit`) : ""}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={download}
              disabled={exporting}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-sm font-semibold px-4 py-2.5 hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Download {target.zip ? ".zip" : ".html"}
            </button>
            <button
              type="button"
              onClick={toDrive}
              disabled={exporting}
              title="Save to Google Drive"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold px-3 py-2.5 hover:bg-gray-50 disabled:opacity-60 cursor-pointer"
            >
              <CloudUpload className="w-4 h-4" /> Drive
            </button>
          </div>
          {missing.length > 0 && <p className="text-xs text-gray-500">Still needed: {missing.join(", ")}.</p>}
        </div>
      </aside>

      <MediaPickerModal
        isOpen={pickerFor != null}
        onClose={() => setPickerFor(null)}
        onCancel={() => setPickerFor(null)}
        onApply={onPicked}
        nonImagesAsMedia
        activeBrand={activeBrand}
        showToast={showToast}
        maxSelectable={1}
      />
    </div>
  );
}
