"use client";

// app/(components)/composer/MediaMenu.jsx
// ─────────────────────────────────────────────────────────────────────────────
// The composer's "Add multimedia" button and its menu, laid out like
// Metricool's:
//
//   Add image                 → upload window: files from the computer, or a link
//   Add video                 → upload window: files from the computer, or a link
//   ───────────
//   My library                → the brand's gallery (MediaPickerModal)
//   Brand images              → the brand's own images
//   Generate with AI          → Magic Studio's stock-image generator
//   ───────────
//   Magic Studio              → what its tools have generated (StudioMediaPicker)
//   Creative Studio           → the brand's saved designs, painted to an image
//   ───────────
//   Stock images          ›   → Pexels search, with Pexels' colour filter
//   Stock videos          ›   → Pexels search
//
// Metricool's third group is Adobe Express / Google Drive / Canva — apps the
// app has no connection to, so their place is taken by the app's own sources.
// Stock media comes through the app's /api/pexels proxy (free, the key stays
// on the server). A pick hands back a hosted link the networks can fetch.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  FolderOpen,
  ImageIcon,
  ImagePlus,
  Images,
  Search,
  Sparkles,
  Video,
  Clapperboard,
  Palette,
  Wand2,
  Upload,
  Link2,
  Loader2,
  X,
} from "lucide-react";
import MediaPickerModal from "@/app/(components)/MediaPickerModal";
import ResponsiveModal from "@/app/(components)/ui/ResponsiveModal";
import FloatingPanel from "./FloatingPanel";
import StudioPanel from "./StudioPanel";

// Pexels' named colours (photos only).
const COLORS = [
  ["", "Any colour"],
  ["red", "#ef4444"],
  ["orange", "#f97316"],
  ["yellow", "#eab308"],
  ["green", "#22c55e"],
  ["turquoise", "#14b8a6"],
  ["blue", "#3b82f6"],
  ["violet", "#8b5cf6"],
  ["pink", "#ec4899"],
  ["brown", "#92400e"],
  ["black", "#111827"],
  ["gray", "#9ca3af"],
  ["white", "#ffffff"],
];

const isVideoUrl = (src = "") => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(src);

/** The best mp4 Pexels offers up to 1080p — big enough to post, small enough to fetch. */
function pickVideoFile(video) {
  const files = (video.video_files || []).filter((f) => /mp4/i.test(f.file_type || ""));
  const fit = files.filter((f) => (f.height || 0) <= 1920 && (f.width || 0) <= 1920);
  const pool = fit.length ? fit : files;
  return pool.sort((a, b) => (b.width || 0) - (a.width || 0))[0];
}

/**
 * Where a flyout sits: beside the menu, level with the row it opened from, and
 * kept inside the window — moved up if it would run off the bottom, and onto
 * the menu's left if there's no room on the right. Writes straight to the
 * element's style (no state), like FloatingPanel.
 *
 * The 8px between menu and flyout is PADDING, not margin, so it belongs to the
 * flyout: the pointer crossing it is still inside the menu's subtree, and the
 * menu's mouseleave doesn't close the flyout on the way over.
 */
function Flyout({ top, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      el.style.top = `${top}px`;
      el.style.left = "100%";
      el.style.right = "auto";
      el.style.paddingLeft = "8px";
      el.style.paddingRight = "0";
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth - 8) {
        el.style.left = "auto";
        el.style.right = "100%";
        el.style.paddingLeft = "0";
        el.style.paddingRight = "8px";
      }
      const overflow = r.bottom - (window.innerHeight - 8);
      if (overflow > 0) el.style.top = `${Math.max(top - overflow, 8 - el.offsetParent.getBoundingClientRect().top)}px`;
      el.style.visibility = "visible";
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(el);
    return () => resize.disconnect();
  }, [top]);
  return (
    <div ref={ref} className="absolute" style={{ visibility: "hidden" }}>
      {children}
    </div>
  );
}

/**
 * Metricool's "Image upload" / "Video upload" window: From computer (click or
 * drop files, see them, Accept) or From URL (a direct link to a public file).
 * A link is loaded in the browser first, so one that isn't really an image or
 * video — or isn't public — is refused here rather than by the network.
 */
function UploadDialog({ kind, multiple, onClose, onFiles, onLink }) {
  const isVideo = kind === "video";
  const [tab, setTab] = useState("computer");
  const [files, setFiles] = useState([]);
  const [url, setUrl] = useState("");
  const [state, setState] = useState({ checking: false, error: "" });
  const [over, setOver] = useState(false);
  const inputRef = useRef(null);

  const take = (list) => {
    const all = [...(list || [])];
    const ok = all.filter((f) => f.type.startsWith(isVideo ? "video/" : "image/"));
    setState({ checking: false, error: ok.length < all.length ? `Only ${isVideo ? "videos" : "images"} can be added here.` : "" });
    if (ok.length) setFiles((prev) => (multiple ? [...prev, ...ok] : ok.slice(0, 1)));
  };

  // Load the link the way a network would, without keeping it.
  const checkLink = (src) =>
    new Promise((resolve, reject) => {
      const el = isVideo ? document.createElement("video") : new Image();
      const done = (ok) => {
        clearTimeout(timer);
        el.onload = el.onerror = el.onloadedmetadata = null;
        ok ? resolve() : reject();
      };
      const timer = setTimeout(() => done(false), 15000);
      if (isVideo) {
        el.preload = "metadata";
        el.onloadedmetadata = () => done(true);
      } else {
        el.onload = () => done(true);
      }
      el.onerror = () => done(false);
      el.src = src;
    });

  const link = url.trim();
  const linkValid = /^https?:\/\/\S+$/i.test(link);
  const canAccept = tab === "computer" ? files.length > 0 : linkValid && !state.checking;

  const accept = async () => {
    if (tab === "computer") {
      onFiles(files);
      onClose();
      return;
    }
    setState({ checking: true, error: "" });
    try {
      await checkLink(link);
    } catch {
      setState({
        checking: false,
        error: `Couldn't open ${isVideo ? "a video" : "an image"} at this link. It has to be a direct, public link to the file.`,
      });
      return;
    }
    const name = decodeURIComponent(link.split("?")[0].split("/").pop() || "") || (isVideo ? "video" : "image");
    onLink({ type: kind, url: link, previewUrl: link, name });
    onClose();
  };

  const tabCls = (id) =>
    `flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
      tab === id ? "bg-surface text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"
    }`;

  return (
    <ResponsiveModal
      isOpen
      onClose={onClose}
      title={isVideo ? "Video upload" : "Image upload"}
      icon={isVideo ? Video : ImageIcon}
      size="md"
      zIndex={130}
      footer={
        <>
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">
            Cancel
          </button>
          <button
            type="button"
            onClick={accept}
            disabled={!canAccept}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#003dda] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {state.checking && <Loader2 className="h-4 w-4 animate-spin" />}
            {tab === "computer" && files.length > 1 ? `Add ${files.length}` : "Accept"}
          </button>
        </>
      }
    >
      <div className="mb-4 inline-flex rounded-lg bg-gray-100 p-1">
        <button type="button" className={tabCls("computer")} onClick={() => setTab("computer")}>
          <Upload className="h-3.5 w-3.5" /> From computer
        </button>
        <button type="button" className={tabCls("url")} onClick={() => setTab("url")}>
          <Link2 className="h-3.5 w-3.5" /> From URL
        </button>
      </div>

      {tab === "computer" ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept={isVideo ? "video/*" : "image/*"}
            multiple={multiple}
            className="hidden"
            onChange={(e) => {
              take(e.target.files);
              e.target.value = ""; // the same file can be picked again
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              take(e.dataTransfer.files);
            }}
            className={`flex h-32 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-sm transition-colors ${
              over ? "border-[#003dda] bg-blue-50 text-[#003dda]" : "border-gray-300 text-gray-500 hover:border-gray-400"
            }`}
          >
            <Upload className="h-5 w-5" />
            Click to select or drag your {multiple ? "files" : "file"} here.
          </button>
          {files.length > 0 && (
            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs text-gray-700">
                  {isVideo ? <Video className="h-3.5 w-3.5 text-gray-400" /> : <ImageIcon className="h-3.5 w-3.5 text-gray-400" />}
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <span className="text-gray-400">
                    {f.size < 1048576 ? `${Math.max(1, Math.round(f.size / 1024))} KB` : `${(f.size / 1048576).toFixed(1)} MB`}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                    className="cursor-pointer rounded p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-gray-600">URL</span>
          <input
            autoFocus
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (state.error) setState({ checking: false, error: "" });
            }}
            onKeyDown={(e) => e.key === "Enter" && canAccept && accept()}
            placeholder={`Enter a direct link to a public ${isVideo ? "video" : "image"}`}
            className="h-10 w-full rounded-lg border border-gray-200 bg-surface px-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-[#003dda]"
          />
        </label>
      )}
      {state.error && <p className="mt-2 text-xs text-red-600">{state.error}</p>}
    </ResponsiveModal>
  );
}

/** One flyout: search Pexels, click a result to add it to the post. */
function StockPanel({ kind, onPick }) {
  const [query, setQuery] = useState("");
  const [color, setColor] = useState("");
  const [state, setState] = useState({ loading: true, items: [], error: null });
  const term = query.trim() || "business"; // something to look at before typing

  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const params = new URLSearchParams({
          query: term,
          type: kind === "video" ? "videos" : "photos",
          per_page: "24",
        });
        if (color && kind === "image") params.set("color", color);
        const res = await fetch(`/api/pexels?${params}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Pexels search failed");
        const items =
          kind === "video"
            ? (data.videos || [])
                .map((v) => ({ id: v.id, thumb: v.image, file: pickVideoFile(v), by: v.user?.name }))
                .filter((v) => v.file?.link)
            : (data.photos || []).map((p) => ({
                id: p.id,
                thumb: p.src?.medium || p.src?.small,
                full: p.src?.large2x || p.src?.large || p.src?.original,
                by: p.photographer,
                alt: p.alt,
              }));
        if (alive) setState({ loading: false, items, error: null });
      } catch (err) {
        if (alive) setState({ loading: false, items: [], error: err.message });
      }
    }, 350);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [term, color, kind]);

  return (
    <div className="flex w-80 flex-col overflow-hidden rounded-xl border border-gray-200 bg-surface shadow-xl">
      <div className="flex items-center gap-2 border-b border-gray-100 p-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={kind === "video" ? "Search free videos" : "Search free photos"}
            className="h-8 w-full rounded-lg border border-gray-200 bg-gray-50 pl-8 pr-2 text-xs text-gray-800 outline-none focus:border-[#003dda]"
          />
        </div>
        {kind === "image" && (
          <select
            value={color}
            onChange={(e) => setColor(e.target.value)}
            aria-label="Colour"
            className="h-8 cursor-pointer rounded-lg border border-gray-200 bg-gray-50 px-1.5 text-xs text-gray-700 outline-none"
          >
            {COLORS.map(([id, label]) => (
              <option key={id || "any"} value={id}>
                {id ? id.charAt(0).toUpperCase() + id.slice(1) : label}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="h-80 overflow-y-auto p-2">
        {state.loading ? (
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="block h-24 animate-pulse rounded-lg bg-gray-100" />
            ))}
          </div>
        ) : state.error ? (
          <p className="p-4 text-center text-xs text-gray-500">{state.error}</p>
        ) : state.items.length === 0 ? (
          <p className="p-4 text-center text-xs text-gray-500">No results for “{term}”.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {state.items.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.by ? `${item.alt || ""} — ${item.by} on Pexels` : undefined}
                onClick={() =>
                  kind === "video"
                    ? onPick({ type: "video", url: item.file.link, previewUrl: item.file.link, name: `pexels-${item.id}.mp4` })
                    : onPick({ type: "image", url: item.full, previewUrl: item.thumb, name: `pexels-${item.id}.jpg` })
                }
                className="group relative h-24 cursor-pointer overflow-hidden rounded-lg bg-gray-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.thumb} alt={item.alt || ""} loading="lazy" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                {kind === "video" && (
                  <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 py-0.5 text-[9px] font-semibold text-white">
                    VIDEO
                  </span>
                )}
                <span className="absolute inset-0 ring-2 ring-inset ring-transparent transition-colors group-hover:ring-[#003dda]" />
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="border-t border-gray-100 px-3 py-1.5 text-right text-[10px] text-gray-400">
        Powered by{" "}
        <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#05a081] hover:underline">
          Pexels
        </a>
      </p>
    </div>
  );
}

/**
 * @param {object} props
 * @param {boolean} [props.disabled]
 * @param {(file: File) => void} props.onFile   A file from the computer (the
 *   composer uploads it).
 * @param {(media: {type, url, previewUrl?, name?}) => void} props.onPick
 *   Already-hosted media (library, stock).
 * @param {object} [props.activeBrand]
 * @param {string} [props.label]        A labelled button instead of the icon.
 * @param {boolean} [props.tile]        A square "+" tile (the ad form's).
 * @param {boolean} [props.imagesOnly]  Leave out the video rows.
 * @param {boolean} [props.multiple]    Several at once: Add image / Add video
 *   take several files from the computer (as Metricool's do), and the library
 *   picker several items — each one goes to onFile / onPick in turn. Off for
 *   slots that hold a single file (an ad's image, its logo).
 * @param {{current: any}} [props.controlRef]  Given `{ open() }`, so the host
 *   can open this menu from elsewhere (an error's "Add media" button).
 */
export default function MediaMenu({ disabled = false, onFile, onPick, activeBrand, label, tile = false, imagesOnly = false, multiple = false, controlRef }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = { open: () => setOpen(true) };
    return () => {
      controlRef.current = null;
    };
  }, [controlRef]);
  // The open flyout and the row it hangs from: { kind, top } or null, where
  // kind is "image" | "video" | "magic" | "creative".
  const [flyout, setFlyout] = useState(null);
  const [picker, setPicker] = useState(null); // MediaPickerModal tab, or null
  const rootRef = useRef(null); // the button's wrapper — the menu's anchor
  const panelRef = useRef(null); // the floating menu (portalled)

  const close = () => {
    setOpen(false);
    setFlyout(null);
  };

  // Outside click and Escape close the menu — and Escape stops there, so it
  // doesn't also close the composer behind it.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target) && !panelRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  // Add image / Add video open the upload window (Metricool's), which takes
  // files from the computer or a link.
  const [upload, setUpload] = useState(null); // "image" | "video" | null
  function chooseImage() {
    setUpload("image");
    close();
  }
  function chooseVideo() {
    setUpload("video");
    close();
  }

  // Every chosen file, in the order picked (one when `multiple` is off).
  const addFiles = (list) => {
    const files = [...(list || [])];
    (multiple ? files : files.slice(0, 1)).forEach((f) => onFile(f));
  };

  const pick = (media) => {
    onPick(media);
    close();
  };

  // A row with a submenu opens it on hover (and on click, for touch); any other
  // row closes it. `top` is the row's place in the menu, so the flyout lines up
  // with the row it came from.
  const openSub = (sub, el) => setFlyout(sub ? { kind: sub, top: el.offsetTop } : null);

  const item = ({ icon: Icon, label, onClick, sub }) => (
    <button
      key={label}
      type="button"
      onClick={sub ? (e) => openSub(sub, e.currentTarget) : onClick}
      onMouseEnter={(e) => openSub(sub, e.currentTarget)}
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-gray-700 transition-colors hover:bg-gray-100 ${
        sub && flyout?.kind === sub ? "bg-gray-100" : ""
      }`}
    >
      <Icon className="h-4 w-4 shrink-0 text-gray-500" />
      <span className="flex-1">{label}</span>
      {sub && <ChevronRight className="h-3.5 w-3.5 text-gray-400" />}
    </button>
  );

  return (
    <div ref={rootRef} className="relative">
      {upload && (
        <UploadDialog
          key={upload}
          kind={upload}
          multiple={multiple}
          onClose={() => setUpload(null)}
          onFiles={addFiles}
          onLink={onPick}
        />
      )}

      {tile ? (
        <button
          type="button"
          onClick={() => (open ? close() : setOpen(true))}
          disabled={disabled}
          title="Add multimedia"
          aria-label="Add multimedia"
          aria-expanded={open}
          className={`flex h-16 w-16 cursor-pointer items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            open ? "border-[#003dda] bg-blue-50 text-[#003dda]" : "border-gray-200 bg-surface text-gray-700 hover:border-gray-300 hover:bg-gray-50"
          }`}
        >
          <Plus className="h-5 w-5" />
        </button>
      ) : label ? (
        // The labelled form — Manage files' "+ Add files ⌄".
        <button
          type="button"
          onClick={() => (open ? close() : setOpen(true))}
          disabled={disabled}
          aria-expanded={open}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ background: "#003dda" }}
        >
          <Plus className="h-4 w-4" />
          {label}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => (open ? close() : setOpen(true))}
          disabled={disabled}
          title="Add multimedia"
          aria-expanded={open}
          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            open ? "bg-gray-100 text-gray-900" : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
          }`}
        >
          <ImagePlus className="h-4.5 w-4.5" />
        </button>
      )}

      {open && (
        // Floats above the whole composer (the edit column scrolls and would
        // clip it), under the button — or above it when there's no room below.
        //
        // ⚠️ ONLY THE MENU IS MEASURED. The flyout hangs off its side
        // (absolutely positioned), so opening one doesn't change the panel's
        // size — when it was a flex sibling, a tall flyout grew the panel and
        // FloatingPanel moved the whole menu to make room.
        <FloatingPanel anchorRef={rootRef} panelRef={panelRef}>
          <div
            className="relative w-56 rounded-xl border border-gray-200 bg-surface p-1.5 shadow-xl"
            // Leaving the menu and its flyout together closes the flyout. The
            // flyout is a descendant, so crossing into it doesn't count.
            onMouseLeave={() => setFlyout(null)}
          >
            {item({ icon: ImageIcon, label: "Add image", onClick: chooseImage })}
            {!imagesOnly && item({ icon: Video, label: "Add video", onClick: chooseVideo })}
            <div className="my-1 border-t border-gray-100" />
            {item({ icon: FolderOpen, label: "My library", onClick: () => { setPicker("library"); close(); } })}
            {item({ icon: Images, label: "Brand images", onClick: () => { setPicker("brand"); close(); } })}
            {item({ icon: Sparkles, label: "Generate with AI", onClick: () => { setPicker("stock"); close(); } })}
            <div className="my-1 border-t border-gray-100" />
            {/* What the app has already made. */}
            {item({ icon: Wand2, label: "Magic Studio", sub: "magic" })}
            {item({ icon: Palette, label: "Creative Studio", sub: "creative" })}
            <div className="my-1 border-t border-gray-100" />
            {item({ icon: Images, label: "Stock images", sub: "image" })}
            {!imagesOnly && item({ icon: Clapperboard, label: "Stock videos", sub: "video" })}

            {flyout && (
              <Flyout top={flyout.top}>
                {flyout.kind === "magic" || flyout.kind === "creative" ? (
                  <StudioPanel
                    key={flyout.kind}
                    source={flyout.kind}
                    onPick={pick}
                    onFile={(file, extra) => onFile(file, extra)}
                    onDone={close}
                    imagesOnly={imagesOnly}
                  />
                ) : (
                  <StockPanel key={flyout.kind} kind={flyout.kind} onPick={pick} />
                )}
              </Flyout>
            )}
          </div>
        </FloatingPanel>
      )}

      {/* The app's own media — library, brand images, AI generation. */}
      <MediaPickerModal
        isOpen={!!picker}
        initialTab={picker || "library"}
        activeBrand={activeBrand}
        // Several at once in the post composer (it checks each network's own
        // limit); one for a single-file slot.
        maxSelectable={multiple ? 10 : 1}
        onClose={() => setPicker(null)}
        onCancel={() => setPicker(null)}
        onApply={(items = [], others = []) => {
          setPicker(null);
          const all = [...items, ...others.map((src) => (typeof src === "string" ? { src } : src))];
          for (const it of multiple ? all : all.slice(0, 1)) {
            const src = it?.src || it?.url;
            if (!src) continue;
            const type = it.type === "video" || isVideoUrl(src) ? "video" : "image";
            onPick({ type, url: src, previewUrl: src, name: it.filename || it.name });
          }
        }}
      />
    </div>
  );
}
