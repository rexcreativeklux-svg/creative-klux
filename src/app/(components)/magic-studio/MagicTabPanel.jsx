"use client";

/**
 * MagicTabPanel.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * A single Magic Studio tool, rendered inside the "Add Media" picker's Generate
 * Stock Images tab. Config-driven: it renders whichever tool `categoryId` names.
 *
 * It REUSES the standalone Magic Studio "machine" — the same per-tool configs
 * (magicStudioConfigs), generate + video-poll APIs (magic-studio-api), backend
 * history (useMagicHistory / MagicHistoryGrid) and on-device engines
 * (useTextToSpeech / useSpeechToText) that power the /magic-studio page. Only the
 * presentation differs: a split pane tuned for the picker.
 *
 * Layout, two panes from `lg` up:
 *   Left, a narrow rail:
 *     1. The input form + inline option rows, scrolling on their own.
 *     2. On-device processing state / session result (Audio-to-Text transcript,
 *        Text-to-Audio audio) — these two tools persist no server history.
 *     3. Generate, pinned under them so it is never scrolled away.
 *   Right, the canvas, one view at a time:
 *     Templates, where the tool has them. Use fills in the form.
 *     History (backend tools only). Selecting a media result there Applies it
 *     back into the parent form via onSelectMedia.
 *
 * Below `lg` the panes stack, with the canvas first in a short scrolling box so a
 * new result stays in view.
 *
 * Image / audio inputs use a DIRECT device file input (no second modal on top of
 * the already-open picker). Image-to-Variations needs a hosted `source_image`,
 * so a device image is uploaded to the gallery first to obtain a URL; Audio-to-
 * Text runs fully on-device on the File itself (nothing is uploaded).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  Loader2,
  ChevronDown,
  History as HistoryIcon,
  Upload,
  FileAudio,
  Mic,
  Square,
  X,
  Download,
  Copy,
  Check,
  RotateCcw,
  Languages,
  Clock,
  Type,
  ImageOff,
  PlusCircle,
  LayoutTemplate,
} from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/context/AuthContext";
import { getMagicConfig } from "@/app/(dashboard)/(pages)/magic-studio/magicStudioConfigs";
import useMagicHistory from "@/app/(dashboard)/(pages)/magic-studio/useMagicHistory";
import MagicHistoryGrid from "@/app/(dashboard)/(pages)/magic-studio/MagicHistoryGrid";
import TemplateGallery from "@/app/(dashboard)/(pages)/magic-studio/TemplateGallery";
import { useToolTemplates } from "@/app/(dashboard)/(pages)/magic-studio/mediaTemplates";
import useTextToSpeech from "@/(lib)/ai-engine/hooks/useTextToSpeech";
import useSpeechToText from "@/(lib)/ai-engine/hooks/useSpeechToText";
import {
  buildSrt,
  buildVtt,
  transcriptFileName,
} from "@/(lib)/ai-engine/tasks/transcriptExports";
import { pickHostedUrl } from "@/(lib)/magic-studio-api";
import { FILE_LIMITS } from "@/utils/helpers";
import AudioCard, { formatClock } from "@/app/(components)/gallery/AudioCard";
import MediaTypeTabs from "@/app/(components)/gallery/MediaTypeTabs";

import { useVoicePreview, useMicRecorder } from "./magicEngineHooks";
import {
  OptionPanelBody,
  summarize,
  ProcessingState,
  TRANSCRIPT_DOWNLOADS,
} from "./magicPanelUI";
import useMagicGenerate from "./useMagicGenerate";

// `pickHostedUrl` used to be duplicated here. It missed the gallery endpoint's
// `file` envelope — so an upload that had genuinely succeeded came back as
// "Upload succeeded but no URL came back". It now lives in magic-studio-api
// beside resolveMediaUrl, so this surface and the Magic Studio composer can't
// drift apart on it again.

/**
 * @param {object} props
 * @param {string} props.categoryId    Config id (e.g. "text_to_image").
 * @param {string[]} [props.selectedMedia] URLs currently selected in the picker
 *   (across both the image and media buckets) — drives the selected ring.
 * @param {(src: string, type: string) => void} props.onSelectMedia Toggle a result
 *   URL in the picker. The picker routes it by `type` into the correct bucket so
 *   images are Applied as images (cropped) and video/audio as media.
 * @param {string[]} [props.allowedTypes] Media types the requesting form accepts
 *   (["image"], ["image","video"], …). A generated result can only be SELECTED /
 *   Applied when its type is in this list — an image-only form can't select
 *   generated audio/video, though those still play/download here.
 * @param {object} [props.activeBrand] Active brand (forwarded to generate).
 */
export default function MagicTabPanel({
  categoryId,
  selectedMedia = [],
  onSelectMedia,
  allowedTypes = ["image"],
  activeBrand: activeBrandProp,
}) {
  const { activeBrand: activeBrandCtx, uploadMedia, token } = useAuth();
  const activeBrand = activeBrandProp || activeBrandCtx;
  const config = getMagicConfig(categoryId);

  /**
   * Tools that start from a picture or a form, but will still take a written
   * note alongside it — declared per tool by `describable` in the configs, and
   * sent as `description`. Reuses `textInput` below, which the typed branch owns
   * and these tools were leaving empty. Mirrors StudioComposer; see the longer
   * note there for why it is opt-in rather than "anything untyped".
   */
  const describable =
    !["prompt", "script", "text"].includes(config?.input) &&
    config?.describable === true;

  /**
   * Tools whose secondary box is REQUIRED rather than a note — Digital Human's
   * script, Video Effects' motion prompt. Mirrors StudioComposer; see the longer
   * note there for why this is a separate flag rather than a widened
   * `describable` (the payload keys off that one).
   */
  const requiresPrompt =
    !["prompt", "script", "text"].includes(config?.input) &&
    config?.requiresPrompt === true;

  /** Either kind of secondary box — what decides the textarea renders. */
  const promptable = describable || requiresPrompt;

  // A prompt or persona tool that also takes a picture. Uses the same image input
  // as the image tools, but goes up through `values` because the words stay the
  // primary input — see referenceImageField in the configs.
  const takesReference = config?.referenceImage === true;

  // ── On-device engines (idle until their tool runs; same shared engines the
  //    standalone modal uses). ──
  const tts = useTextToSpeech();
  const voicePreview = useVoicePreview(tts);
  const stt = useSpeechToText();
  const onDeviceEngine =
    config?.engine === "stt" ? stt : config?.engine === "tts" ? tts : null;

  // ── History (backend tools + logged in). On-device tools persist nothing, so
  //    they never show a History section (decision: hidden for those two). ──
  const isLoggedIn = !!token;
  const usesHistory = isLoggedIn && !config?.onDevice;
  const history = useMagicHistory(usesHistory ? config?.historyTool : null, {
    enabled: usesHistory,
  });

  // ── Option values (seeded from each option's default + persona sub-fields) ──
  const [values, setValues] = useState(() => {
    const seed = {};
    (config?.options || []).forEach((o) => (seed[o.key] = o.default));
    if (config?.input === "persona") {
      seed.personaName = "";
      seed.personaAge = "";
      seed.personaOccupation = "";
      seed.personaTone = "";
    }
    return seed;
  });
  const setValue = (key, val) => setValues((p) => ({ ...p, [key]: val }));

  // ── Primary input state (shape depends on config.input) ──
  const [textInput, setTextInput] = useState("");
  const [imageInput, setImageInput] = useState(null); // { url, preview, objectUrl }
  const [uploadingImage, setUploadingImage] = useState(false);
  const [audioInput, setAudioInput] = useState(null); // File
  const [audioMeta, setAudioMeta] = useState(null); // { previewUrl, duration }
  const [audioMode, setAudioMode] = useState("upload"); // "upload" | "record"
  /**
   * A SECOND media input, for the one tool that takes two: Digital Human's
   * voice track — { url, objectUrl }.
   *
   * ⚠️ NOT `audioInput` ABOVE. That is a local File for Audio to Text, which
   * transcribes it here and never hosts it. This one is uploaded to the gallery
   * on the way in, because it rides into the payload as a hosted `audio_url`.
   *
   * ⚠️ A DEVICE UPLOAD RATHER THAN THE GALLERY PICKER the composer uses. This
   * panel IS the picker — opening a second one on top of it would be a modal
   * inside a modal. The file still lands in the gallery either way, so a track
   * added here is pickable from the composer afterwards, and vice versa.
   */
  const [voiceTrack, setVoiceTrack] = useState(null);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const extraAudio = config?.extraInput?.kind === "audio";

  // Which option row is expanded — a single key so opening one closes the rest
  // (only one open at a time).
  const [openOption, setOpenOption] = useState(null);
  const toggleOption = (key) =>
    setOpenOption((prev) => (prev === key ? null : key));
  const closeOption = () => setOpenOption(null);
  const [result, setResult] = useState(null); // on-device session result
  const [copied, setCopied] = useState(false);
  // On-device audio result → hosted URL once saved for selection (id → url).
  const savedAudioRef = useRef(new Map());

  const imageFileRef = useRef(null);
  const audioFileRef = useRef(null);
  const voiceFileRef = useRef(null);
  const formColumnRef = useRef(null);

  const templates = useToolTemplates(categoryId);

  // What the canvas shows, once someone has chosen. Null until then, when it opens
  // on templates unless a run is still going — that wait lives in history.
  const [canvasView, setCanvasView] = useState(null);

  // Use on a template: its prompt and any option values that suit it go into the
  // form, then back to the top of the rail so the filled-in form is in view.
  // scrollIntoView is for the stacked layout, where the form is below the canvas
  // that was just tapped; side by side it is already visible and this does nothing.
  const applyTemplate = (template) => {
    setTextInput(template.prompt);
    if (template.values) setValues((prev) => ({ ...prev, ...template.values }));
    formColumnRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    formColumnRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  // Revoke object URLs on unmount (also fires on sub-tab switch — the panel is
  // remounted per category by the picker).
  useEffect(
    () => () => {
      if (imageInput?.objectUrl) URL.revokeObjectURL(imageInput.objectUrl);
      if (audioMeta?.previewUrl) URL.revokeObjectURL(audioMeta.previewUrl);
      if (voiceTrack?.objectUrl) URL.revokeObjectURL(voiceTrack.objectUrl);
    },
    [imageInput, audioMeta, voiceTrack],
  );

  // The single "primary input" passed to generate/validate.
  const primaryInput = useMemo(() => {
    switch (config?.input) {
      case "prompt":
      case "script":
      case "text":
        return textInput;
      case "image":
        return imageInput?.url || null;
      case "audio":
        return audioInput;
      default:
        return null; // persona uses values.*
    }
  }, [config, textInput, imageInput, audioInput]);

  // Free the previous on-device result's blob URLs before replacing it.
  const releaseResultUrls = (res) => {
    res?.assets?.forEach((a) => {
      if (typeof a.src === "string" && a.src.startsWith("blob:")) tts.release(a.src);
    });
  };
  const handleResult = (res) => {
    releaseResultUrls(result);
    setResult(res);
  };

  const { generating, error, generate } = useMagicGenerate({
    config,
    usesHistory,
    history,
    tts,
    stt,
    onResult: handleResult,
    beforeGenerate: () => voicePreview.stop(),
  });

  // ── Input handlers ──────────────────────────────────────────────────────────
  // Image (Image to Variations): device pick. The backend needs a hosted
  // `source_image`, so upload the file to the gallery to obtain a URL, then keep
  // a local object URL for instant preview.
  const handleImageFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUploadingImage(true);
    const t = toast.loading("Uploading image…");
    try {
      const data = await uploadMedia(file);
      const hosted = pickHostedUrl(data);
      if (!hosted) throw new Error("Upload succeeded but no URL came back.");
      setImageInput({ url: hosted, preview: objectUrl, objectUrl });
      toast.success("Image ready", { id: t });
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      console.error("❌ [magic-studio] image upload failed:", err);
      toast.error(err?.message || "Couldn't upload that image.", { id: t });
    } finally {
      setUploadingImage(false);
    }
  };
  const clearImage = () => {
    if (imageInput?.objectUrl) URL.revokeObjectURL(imageInput.objectUrl);
    setImageInput(null);
  };

  // Voice track (Digital Human): device pick, uploaded to the gallery so the
  // backend has a URL it can fetch. Mirrors handleImageFile — same upload, same
  // instant local preview, same failure handling.
  const handleVoiceTrackFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      toast.error("Please choose an audio file.");
      return;
    }
    // The gallery's own ceiling for audio (FILE_LIMITS in utils/helpers.js — it
    // mirrors the backend's rule), checked here so the user learns it before
    // waiting on an upload that is going to be rejected.
    if (file.size > FILE_LIMITS.audio) {
      toast.error("Audio files must be under 10 MB.");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUploadingVoice(true);
    const t = toast.loading("Uploading voice track…");
    try {
      const data = await uploadMedia(file);
      const hosted = pickHostedUrl(data);
      if (!hosted) throw new Error("Upload succeeded but no URL came back.");
      setVoiceTrack({ url: hosted, objectUrl });
      toast.success("Voice track ready", { id: t });
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      console.error("❌ [magic-studio] voice track upload failed:", err);
      toast.error(err?.message || "Couldn't upload that audio.", { id: t });
    } finally {
      setUploadingVoice(false);
    }
  };
  const clearVoiceTrack = () => {
    if (voiceTrack?.objectUrl) URL.revokeObjectURL(voiceTrack.objectUrl);
    setVoiceTrack(null);
  };

  // Audio (Audio to Text): device pick or mic. Runs on-device — nothing uploaded.
  const handleAudioFile = (file) => {
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      toast.error("File size must be under 100 MB.");
      return;
    }
    if (audioMeta?.previewUrl) URL.revokeObjectURL(audioMeta.previewUrl);
    const previewUrl = URL.createObjectURL(file);
    setAudioInput(file);
    setAudioMeta({ previewUrl, duration: null });
    const probe = new Audio(previewUrl);
    probe.onloadedmetadata = () =>
      setAudioMeta((m) => ({ ...m, duration: probe.duration }));
  };
  const recorder = useMicRecorder(handleAudioFile);
  const clearAudio = () => {
    recorder.stop();
    if (audioMeta?.previewUrl) URL.revokeObjectURL(audioMeta.previewUrl);
    setAudioInput(null);
    setAudioMeta(null);
  };

  const handleInspire = () => {
    const list = config?.inputConfig?.inspire;
    if (config.input === "persona") {
      const personas = config?.inputConfig?.inspire;
      if (!personas?.length) return;
      const pick = personas[Math.floor(Math.random() * personas.length)];
      setValue("personaName", pick.name);
      setValue("personaOccupation", pick.occupation);
      setValue("personaTone", pick.tone);
      return;
    }
    if (!list?.length) return;
    setTextInput(list[Math.floor(Math.random() * list.length)]);
  };

  const handleGenerate = () => {
    // The wait and the result both land in History, so go where they'll appear.
    setCanvasView("history");
    generate({
      primaryInput,
      // On a describable tool the box holds a note about the source, not the
      // source itself — it rides in `values` and the config sends it as
      // `description`. Typed tools already have these words as primaryInput.
      // `description` is this surface's name for the secondary box, not the wire
      // name — each config's `generate` decides what to call it. Mirrors
      // StudioComposer; see the ⚠️ there.
      values: {
        ...values,
        ...(promptable ? { description: textInput.trim() } : {}),
        // The second media input, where a tool declares one. Same key the
        // composer sends it under, so one `generate` reads both surfaces.
        ...(extraAudio ? { audioUrl: voiceTrack?.url || null } : {}),
        ...(takesReference ? { referenceImage: imageInput?.url || "" } : {}),
      },
      activeBrand,
    });
  };

  const resetResult = () => {
    releaseResultUrls(result);
    setResult(null);
  };

  // ── Selection into the picker ────────────────────────────────────────────────
  // Pass the item TYPE so the picker routes it into the right bucket — image
  // results are Applied as images (cropped), video/audio as media.
  const toggleHistorySelect = (item) => {
    if (item?.url) onSelectMedia?.(item.url, item.type);
  };

  // On-device audio (Text to Audio) → save to gallery once to get a hosted URL,
  // then toggle it in the picker's selection (all media is applyable).
  const [savingAudioId, setSavingAudioId] = useState(null);
  const handleUseAudio = async (asset) => {
    const cached = savedAudioRef.current.get(asset.id);
    if (cached) {
      onSelectMedia?.(cached, "audio");
      return;
    }
    const blob =
      asset.blob ||
      (asset.src ? await fetch(asset.src).then((r) => r.blob()) : null);
    if (!blob) {
      toast.error("This audio can't be added.");
      return;
    }
    setSavingAudioId(asset.id);
    const t = toast.loading("Adding audio to your selection…");
    try {
      const ext = asset.format || (blob.type?.includes("wav") ? "wav" : "mp3");
      const mime =
        blob.type || (ext === "wav" ? "audio/wav" : "audio/mpeg");
      const file = new File([blob], `magic-audio-${asset.id}.${ext}`, {
        type: mime,
      });
      const data = await uploadMedia(file);
      const hosted = pickHostedUrl(data);
      if (!hosted) throw new Error("Saved but no URL came back.");
      savedAudioRef.current.set(asset.id, hosted);
      onSelectMedia?.(hosted, "audio");
      toast.success("Added to selection", { id: t });
    } catch (err) {
      console.error("❌ [magic-studio] add audio failed:", err);
      toast.error(err?.message || "Couldn't add that audio.", { id: t });
    } finally {
      setSavingAudioId(null);
    }
  };

  // ── Transcript actions (Audio to Text session result) ──
  const copyTranscript = async () => {
    if (!result?.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy to clipboard.");
    }
  };
  const downloadTranscript = (kind) => {
    if (!result?.text) return;
    try {
      let content = result.text;
      let mime = "text/plain";
      if (kind === "srt") {
        content = buildSrt(result.meta?.segments || [], {
          durationSec: result.meta?.durationSec,
        });
        mime = "application/x-subrip";
      } else if (kind === "vtt") {
        content = buildVtt(result.meta?.segments || [], {
          durationSec: result.meta?.durationSec,
        });
        mime = "text/vtt";
      }
      if (!content) {
        toast.error("No timed segments came back — download the TXT instead.");
        return;
      }
      const blob = new Blob([content], { type: `${mime};charset=utf-8` });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = transcriptFileName(result.meta?.sourceName, kind);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error("❌ transcript download failed:", e);
      toast.error("Couldn't download the transcript.");
    }
  };
  const downloadAudioAsset = async (asset) => {
    try {
      const blob =
        asset.blob ||
        (asset.src ? await fetch(asset.src).then((r) => r.blob()) : null);
      if (!blob) return;
      const ext = asset.format || (blob.type?.includes("wav") ? "wav" : "mp3");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `magic-${asset.id}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error("❌ audio download failed:", e);
      toast.error("Couldn't download that audio.");
    }
  };

  if (!config) {
    return <p className="text-sm text-gray-400 p-4">Unknown tool.</p>;
  }

  const ic = config.inputConfig || {};
  // A run is showing its wait when this panel started one, OR when history came
  // back with one still going — a generation outlives the surface that asked for
  // it, so reopening the picker mid-generation should find the wait still there
  // rather than an empty grid. See useMagicHistory's `pending`.
  const waiting = generating || history.pending.length > 0;
  const wordCount = textInput.trim() ? textInput.trim().split(/\s+/).length : 0;
  const readTime = Math.max(5, Math.round(wordCount / 2.5));
  const resultType = config.resultType === "auto" ? "image" : config.resultType;
  const generateDisabled =
    generating ||
    uploadingImage ||
    Boolean(voicePreview.loadingId) ||
    recorder.recording ||
    // A tool that requires its secondary box can't run without it. Without this
    // the button invites a run that validate() rejects a moment later — see
    // requiresPrompt above.
    (requiresPrompt && !textInput.trim()) ||
    // Same for a required SECOND media input — a portrait with no voice track
    // is half a run.
    uploadingVoice ||
    (extraAudio && config.extraInput.required && !voiceTrack?.url);

  const hasTemplates = templates?.length > 0;
  const hasCanvas = usesHistory || hasTemplates;
  const activeCanvas = !usesHistory
    ? "templates"
    : !hasTemplates
      ? "history"
      : canvasView || (waiting ? "history" : "templates");
  const canvasTabs = [
    ...(hasTemplates
      ? [{ id: "templates", label: "Templates", icon: LayoutTemplate }]
      : []),
    ...(usesHistory
      ? [{ id: "history", label: "History", icon: HistoryIcon }]
      : []),
  ];

  return (
    <div
      className={`grid grid-cols-1 lg:h-full lg:grid-rows-[minmax(0,1fr)] ${hasCanvas ? "lg:grid-cols-[minmax(20rem,25rem)_minmax(0,1fr)]" : ""}`}
    >
      {/* ── Left rail ── */}
      <div className="flex min-h-0 flex-col border-gray-100 lg:border-r">
      <div
        ref={formColumnRef}
        className="hide-scrollbar min-h-0 flex-1 space-y-4 p-4 sm:px-6 lg:overflow-y-auto"
      >
      {/* ── Input form ── */}
      <div className="space-y-4">
        {/* Primary input */}
        {["prompt", "script", "text"].includes(config.input) && (
          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
              {ic.label}
            </label>
            {/* The box and its toolbar are one field, so a long prompt scrolls
                above Inspire me and the counter instead of running under them. */}
            <div className="rounded-2xl border border-gray-200 bg-surface transition-colors focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20">
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={ic.placeholder}
                rows={6}
                maxLength={ic.maxLength}
                className="block w-full resize-none rounded-t-2xl bg-transparent px-3.5 pt-3 pb-1 text-sm focus:outline-none placeholder:text-gray-400"
              />
              <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5">
                {ic.inspire?.length > 0 ? (
                  <button
                    onClick={handleInspire}
                    className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-gray-500 transition-colors hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Inspire me
                  </button>
                ) : (
                  <span />
                )}
                {ic.maxLength && (
                  <span className="pr-1 text-[10px] tabular-nums text-gray-400">
                    {textInput.length}/{ic.maxLength}
                  </span>
                )}
              </div>
            </div>
            {ic.showReadTime && textInput.trim() && (
              <p className="text-[10px] font-medium text-blue-500 mt-1.5">
                {wordCount} words · ~{readTime}s read time
              </p>
            )}
          </div>
        )}

        {/* Image input — device pick only */}
        {(config.input === "image" || takesReference) && (
          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
              {takesReference ? (
                <>
                  Reference image{" "}
                  <span className="font-medium text-gray-400">(optional)</span>
                </>
              ) : (
                ic.label
              )}
            </label>
            <input
              ref={imageFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) handleImageFile(file);
              }}
            />
            {imageInput ? (
              <div className="relative rounded-2xl overflow-hidden border-2 border-blue-500">
                <img
                  src={imageInput.preview}
                  alt="source"
                  className="w-full h-44 object-cover"
                />
                <button
                  onClick={clearImage}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-red-500 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <button
                  onClick={() => imageFileRef.current?.click()}
                  className="absolute bottom-2 left-2 text-[11px] font-semibold bg-surface/90 border border-gray-200 text-gray-700 hover:text-blue-600 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  Change image
                </button>
              </div>
            ) : (
              <button
                onClick={() => imageFileRef.current?.click()}
                disabled={uploadingImage}
                className="w-full border-2 border-dashed border-gray-200 rounded-2xl py-8 flex flex-col items-center justify-center gap-2 text-sm text-gray-500 hover:border-blue-400 hover:bg-blue-50/40 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {uploadingImage ? (
                  <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                ) : (
                  <Upload className="w-5 h-5" />
                )}
                <span className="text-blue-600 font-semibold">
                  {uploadingImage ? "Uploading…" : "Upload an image"}
                </span>
                <span className="text-[11px] text-gray-400 text-center px-4">
                  Choose an image from your device.
                </span>
              </button>
            )}
          </div>
        )}

        {/* The second input, where a tool declares one — Digital Human's voice
            track. It is what the portrait is lip-synced to, so it sits directly
            under the portrait rather than among the options. */}
        {extraAudio && (
          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
              {config.extraInput.label}
            </label>
            <input
              ref={voiceFileRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) handleVoiceTrackFile(file);
              }}
            />
            {voiceTrack ? (
              <div className="flex items-center gap-3 rounded-2xl border-2 border-blue-500 bg-surface px-3 py-2.5">
                {/* The local file, not the hosted URL — it plays instantly and
                    without a round trip, and it is the same bytes. */}
                <audio
                  src={voiceTrack.objectUrl || voiceTrack.url}
                  controls
                  preload="metadata"
                  className="h-8 min-w-0 flex-1"
                />
                <button
                  onClick={() => voiceFileRef.current?.click()}
                  className="shrink-0 text-[11px] font-semibold text-gray-700 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  Change
                </button>
                <button
                  onClick={clearVoiceTrack}
                  aria-label="Remove the voice track"
                  className="shrink-0 text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => voiceFileRef.current?.click()}
                disabled={uploadingVoice}
                className="w-full border-2 border-dashed border-gray-200 rounded-2xl py-6 flex flex-col items-center justify-center gap-2 text-sm text-gray-500 hover:border-blue-400 hover:bg-blue-50/40 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {uploadingVoice ? (
                  <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                ) : (
                  <Upload className="w-5 h-5" />
                )}
                <span className="text-blue-600 font-semibold">
                  {uploadingVoice ? "Uploading…" : "Upload a voice track"}
                </span>
                <span className="text-[11px] text-gray-400 text-center px-4">
                  {config.extraInput.emptyHint || config.extraInput.helper}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Audio input — device pick or mic (on-device) */}
        {config.input === "audio" && (
          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
              {ic.label}
            </label>
            <input
              ref={audioFileRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) handleAudioFile(file);
              }}
            />
            {audioInput ? (
              <div className="border border-blue-200 bg-blue-50/40 rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="bg-blue-100 p-2.5 rounded-lg shrink-0">
                    <FileAudio className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">
                      {audioInput.name}
                    </p>
                    <p className="text-[10px] text-gray-500 mt-0.5">
                      {(audioInput.size / 1024 / 1024).toFixed(2)} MB
                      {audioMeta?.duration
                        ? ` · ${formatClock(audioMeta.duration)}`
                        : ""}
                    </p>
                  </div>
                  <button
                    onClick={clearAudio}
                    className="shrink-0 p-1 hover:bg-red-50 hover:text-red-500 rounded-lg transition-all text-gray-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {audioMeta?.previewUrl && (
                  <audio
                    src={audioMeta.previewUrl}
                    controls
                    className="w-full mt-3 h-8"
                  />
                )}
              </div>
            ) : (
              <>
                <div className="flex p-1 bg-gray-100 rounded-xl mb-3">
                  {[
                    { id: "upload", label: "Upload", Icon: Upload },
                    { id: "record", label: "Record", Icon: Mic },
                  ].map((tab) => {
                    const active = audioMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() =>
                          !recorder.recording && setAudioMode(tab.id)
                        }
                        disabled={recorder.recording}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${active ? "bg-surface text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                      >
                        <tab.Icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                {audioMode === "record" ? (
                  <div className="w-full border-2 border-dashed border-gray-200 rounded-2xl py-8 flex flex-col items-center justify-center gap-3">
                    {recorder.recording ? (
                      <>
                        <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                          <span className="relative flex h-3 w-3">
                            <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 animate-ping" />
                            <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
                          </span>
                          <span className="tabular-nums">
                            {formatClock(recorder.elapsed)}
                          </span>
                        </div>
                        <button
                          onClick={recorder.stop}
                          className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
                        >
                          <Square className="w-3.5 h-3.5 fill-white" />
                          Stop &amp; use
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={recorder.start}
                          aria-label="Start recording"
                          className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer"
                        >
                          <Mic className="w-6 h-6" />
                        </button>
                        <span className="text-blue-600 font-semibold text-sm">
                          Tap to record
                        </span>
                        <span className="text-[11px] text-gray-400 text-center px-4">
                          Record straight from your microphone
                        </span>
                      </>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={() => audioFileRef.current?.click()}
                    className="w-full border-2 border-dashed border-gray-200 rounded-2xl py-8 flex flex-col items-center justify-center gap-2 text-sm text-gray-500 hover:border-blue-400 hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <Upload className="w-5 h-5" />
                    <span className="text-blue-600 font-semibold">
                      Upload audio
                    </span>
                    <span className="text-[11px] text-gray-400 text-center px-4">
                      MP3 · WAV · OGG · M4A · WEBM · up to 100 MB · transcribed
                      on your device
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* Persona fields */}
        {config.input === "persona" && (
          <div className="space-y-3">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
                  Persona name
                </label>
                <input
                  value={values.personaName}
                  onChange={(e) => setValue("personaName", e.target.value)}
                  placeholder="e.g. Jane Doe"
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <button
                onClick={handleInspire}
                className="shrink-0 text-xs font-semibold bg-surface border border-gray-200 text-gray-500 hover:border-blue-400 hover:text-blue-600 px-3 py-2.5 rounded-lg cursor-pointer transition-all"
              >
                ✨ Inspire
              </button>
            </div>
            {ic.ageGroups && (
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
                  Age
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {ic.ageGroups.map((a) => (
                    <button
                      key={a.value}
                      onClick={() => setValue("personaAge", a.value)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${values.personaAge === a.value ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 bg-gray-50 text-gray-600 hover:border-gray-300"}`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
                <input
                  value={
                    /^\d+$/.test(values.personaAge) ? values.personaAge : ""
                  }
                  onChange={(e) => setValue("personaAge", e.target.value)}
                  placeholder="Or exact age (e.g. 32)"
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
                Occupation
              </label>
              <input
                value={values.personaOccupation}
                onChange={(e) => setValue("personaOccupation", e.target.value)}
                placeholder="e.g. Marketing Manager"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-2"
              />
              {ic.occupations && (
                <div className="flex flex-wrap gap-1.5">
                  {ic.occupations.slice(0, 6).map((o) => (
                    <button
                      key={o}
                      onClick={() => setValue("personaOccupation", o)}
                      className={`px-2.5 py-1 rounded-md border text-[10px] font-semibold transition-all cursor-pointer ${values.personaOccupation === o ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 bg-gray-50 text-gray-500 hover:border-gray-300"}`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {ic.tones && (
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
                  Communication tone
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ic.tones.map((t) => {
                    const Icon = t.icon;
                    const active = values.personaTone === t.value;
                    return (
                      <button
                        key={t.value}
                        onClick={() => setValue("personaTone", t.value)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-all cursor-pointer ${active ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 bg-gray-50 text-gray-500 hover:border-gray-300"}`}
                      >
                        {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                        {t.value}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* The optional description, for the tools whose real input is a picture
            or a form. Sits AFTER that input and before the options: it is a note
            about the thing above it, and putting it first would read as the
            primary field on a tool where it is the one part you can skip.
            No "Inspire me" here — see the ⚠️ on persona_generator's inputConfig. */}
        {promptable && (
          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">
              {/* A required box is the tool's real input, so it gets the tool's
                  own word for it and no "(optional)" — that tag on a field the
                  submit button waits for is the label contradicting the UI. */}
              {requiresPrompt ? ic.label || "Prompt" : "Description"}{" "}
              {!requiresPrompt && (
                <span className="font-medium text-gray-400">(optional)</span>
              )}
            </label>
            <div className="relative">
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={ic.placeholder}
                rows={3}
                maxLength={ic.maxLength}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-2xl text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none placeholder:text-xs placeholder:text-gray-400"
              />
              {ic.maxLength && (
                <span className="absolute bottom-3 right-3 text-[10px] text-gray-400">
                  {textInput.length}/{ic.maxLength}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Inline option rows — one settings list; each row expands in place
            (no floating panel). */}
        {config.options?.length > 0 && (
          <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200">
            {config.options.map((option) => {
              const open = openOption === option.key;
              return (
                <div key={option.key}>
                  <button
                    onClick={() => toggleOption(option.key)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-sm transition-colors hover:bg-gray-50 cursor-pointer"
                  >
                    <span className="shrink-0 text-gray-500">
                      {option.label}
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5 font-medium text-gray-900">
                      <span className="truncate">
                        {summarize(option, values[option.key])}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
                      />
                    </span>
                  </button>
                  {open && (
                    <div className="bg-surface border-t border-gray-100">
                      <OptionPanelBody
                        narrow
                        option={option}
                        value={values[option.key]}
                        voicePreview={voicePreview}
                        onSelect={(val, opts) => {
                          setValue(option.key, val);
                          // An option that seeds the prompt box — declared by
                          // the config as `promptFrom`. Mirrors StudioComposer;
                          // see the ⚠️ there. Only when there are words to seed,
                          // so a "write your own" card leaves the box alone.
                          if (config?.promptFrom?.option === option.key) {
                            const seeded = config.promptFrom.resolve(val);
                            if (seeded) setTextInput(seeded);
                          }
                          // …and one may select the source image with it — a
                          // template is a prompt AND the frame it was written
                          // for. Mirrors StudioComposer; see the ⚠️ there.
                          // The URL is app-hosted (/public), so it needs no
                          // upload and no object URL to clean up.
                          if (config?.imageFrom?.option === option.key) {
                            const seededImage = config.imageFrom.resolve(val);
                            if (seededImage) {
                              clearImage();
                              setImageInput({
                                url: seededImage,
                                preview: seededImage,
                                objectUrl: null,
                              });
                            }
                          }
                          // See OptionPanelBody — a colour drag or a hex being
                          // typed fires this continuously and must not collapse
                          // the row it is being typed into.
                          if (!opts?.keepOpen) closeOption();
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── On-device processing + session result ── */}
      {config.onDevice && generating && (
        <ProcessingState
          config={config}
          engineType={config.engine}
          engine={onDeviceEngine}
        />
      )}

      {/* Audio-to-Text transcript (session; copy-only, not selectable) */}
      {!usesHistory && !generating && resultType === "text" && result?.text && (
        <div className="rounded-2xl border border-gray-200 bg-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-gray-500">
              Transcript
            </span>
            <div className="flex items-center gap-2">
              <TranscriptDownload
                hasSegments={(result?.meta?.segments?.length || 0) > 0}
                onDownload={downloadTranscript}
              />
              <button
                onClick={copyTranscript}
                className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
            {result.text}
          </p>
          {result.meta && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-gray-100 pt-3 text-[11px] text-gray-400">
              <span className="flex items-center gap-1.5">
                <Languages className="w-3.5 h-3.5" />
                {result.meta.languageLabel}
              </span>
              {result.meta.durationSec > 0 && (
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {formatClock(result.meta.durationSec)}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5" />
                {result.meta.words} {result.meta.words === 1 ? "word" : "words"}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Text-to-Audio result (session; save-to-select) */}
      {!usesHistory &&
        !generating &&
        resultType === "audio" &&
        result?.assets?.length > 0 && (
          <div className="rounded-2xl border border-gray-200 bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">
                Result
              </span>
              <button
                onClick={resetResult}
                className="flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-blue-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> New generation
              </button>
            </div>
            {result.assets.map((a, i) => {
              const savedUrl = savedAudioRef.current.get(a.id);
              const selected = savedUrl && selectedMedia.includes(savedUrl);
              return (
                <div key={a.id} className="space-y-2">
                  <AudioCard
                    asset={a}
                    index={i}
                    onDownload={downloadAudioAsset}
                    onOpenMenu={() => {}}
                  />
                  {/* Only offer selection when the requesting form accepts audio. */}
                  {allowedTypes.includes("audio") && (
                    <button
                      onClick={() => handleUseAudio(a)}
                      disabled={savingAudioId === a.id}
                      className={`w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${selected ? "bg-blue-600 text-white" : "border border-blue-200 text-blue-600 hover:bg-blue-50"}`}
                    >
                      {savingAudioId === a.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : selected ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <PlusCircle className="w-3.5 h-3.5" />
                      )}
                      {selected ? "Added to selection" : "Add to selection"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

      {/* On-device empty hint (before first run) */}
      {config.onDevice && !generating && !result && (
        <div className="flex flex-col items-center justify-center py-6 text-gray-300 gap-2">
          <ImageOff className="w-6 h-6" />
          <p className="text-xs text-gray-400">
            Your result will appear here after you generate.
          </p>
        </div>
      )}

      </div>

      {/* ── Generate — pinned to the foot of the rail ── */}
      <div className="shrink-0 space-y-2 border-t border-gray-100 p-4 sm:px-6">
        {error && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}
        <button
          onClick={handleGenerate}
          disabled={generateDisabled}
          className="w-full py-3 rounded-2xl text-sm cursor-pointer font-semibold text-white transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed bg-linear-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Generating…
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" /> {config.generateLabel}
            </>
          )}
        </button>
        {config.onDevice && (
          <p className="text-center text-[11px] text-gray-400">
            Runs on your device — private, free, and unlimited.
          </p>
        )}
      </div>
      </div>

      {/* ── Canvas: History and Templates ── */}
      {hasCanvas && (
        <div className="order-first flex min-h-0 flex-col border-b border-gray-100 lg:order-0 lg:border-b-0">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-6">
            <div className="flex items-center gap-2">
              <MediaTypeTabs
                tabs={canvasTabs}
                active={activeCanvas}
                onChange={setCanvasView}
                counts={{ history: history.items.length }}
                variant="pill"
              />
              {waiting && (
                <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
              )}
            </div>
            <p className="text-xs text-gray-400">
              {activeCanvas === "history"
                ? "Click a result to select it · Deleted after 30 days"
                : "Use a template to fill in your prompt"}
            </p>
          </div>

          {/* Each view keeps its own scroll box and stays mounted while hidden,
              so switching back keeps your place and doesn't reshuffle the
              templates (TemplateGallery shuffles once per mount). */}
          {usesHistory && (
            <div
              className={`min-h-0 flex-1 overflow-y-auto p-4 sm:px-6 max-lg:max-h-[50dvh] ${activeCanvas === "history" ? "" : "hidden"}`}
            >
              {!waiting && !history.loading && history.items.length === 0 ? (
                <p className="text-center text-xs text-gray-400 py-6">
                  Nothing generated yet — your results will appear here.
                </p>
              ) : (
                <MagicHistoryGrid
                  pager={history.pager}
                  items={history.items}
                  loading={history.loading}
                  generating={waiting}
                  generatingLabel={`Generating your ${config.title.toLowerCase()}…`}
                  resultType={resultType}
                  onDelete={history.remove}
                  removingId={history.removingId}
                  uploadMedia={uploadMedia}
                  filePrefix={`magic-${categoryId}`}
                  selectableTypes={allowedTypes}
                  selectedUrls={selectedMedia}
                  onToggleSelect={toggleHistorySelect}
                />
              )}
            </div>
          )}
          {hasTemplates && (
            <div
              className={`min-h-0 flex-1 overflow-y-auto px-1 py-1 sm:px-3 max-lg:max-h-[50dvh] ${activeCanvas === "templates" ? "" : "hidden"}`}
            >
              <TemplateGallery
                templates={templates}
                onUse={applyTemplate}
                columnsClassName="sm:columns-3 xl:columns-4"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Small TXT / SRT / VTT download popover for the transcript result.
function TranscriptDownload({ hasSegments, onDownload }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        Download
        <ChevronDown className="w-3 h-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-20 mt-1 w-60 rounded-xl border border-gray-200 bg-surface p-1 shadow-2xl">
            {TRANSCRIPT_DOWNLOADS.map(
              ({ kind, label, desc, Icon, needsSegments }) => {
                const disabled = needsSegments && !hasSegments;
                return (
                  <button
                    key={kind}
                    disabled={disabled}
                    onClick={() => {
                      setOpen(false);
                      onDownload?.(kind);
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${disabled ? "opacity-40 cursor-not-allowed" : "hover:bg-blue-50/60 cursor-pointer"}`}
                  >
                    <Icon className="mt-0.5 w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span>
                      <span className="block text-xs font-medium text-gray-700">
                        {label}
                      </span>
                      <span className="block text-[11px] text-gray-400">
                        {disabled ? "No timed segments for this clip" : desc}
                      </span>
                    </span>
                  </button>
                );
              },
            )}
          </div>
        </>
      )}
    </div>
  );
}
