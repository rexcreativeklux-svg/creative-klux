"use client";

/**
 * useDesignCardMenu — the ⋯ menu on a generated design's card (Preview, Edit,
 * Publish, Download, Copy link, Save to gallery, Save design), with the
 * lightbox and publish sheet it opens. Shared by Creative Studio's chat pane
 * and the From Website / Start from Scratch results, so a design made either
 * way has the same actions. See designActions.js for how Magic Designs and
 * creatives differ.
 *
 * Render `overlays` once, anywhere: it portals to <body>, because the result
 * panes keep a transform from their slide-in, and a transformed ancestor would
 * pin a `position: fixed` menu to the pane instead of the screen.
 */

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Bookmark, Eye, Pencil } from "lucide-react";
import { toast as sonner } from "sonner";
import { useAuth } from "@/context/AuthContext";
import ResultActionsMenu, {
  buildResultActions,
} from "@/app/(components)/product-studio/ResultActionsMenu";
import { saveUrlToGallery } from "@/app/(components)/product-studio/saveToGallery";
import Lightbox from "@/app/(components)/Lightbox";
import { usePublishFlow } from "@/app/(components)/composer/PublishFlow";
import {
  downloadVariation,
  galleryMetaFor,
  hostedUrlOf,
  isMagicVariation,
  lightboxItemFor,
  paintableDesign,
  savedDesignId,
  saveTypeFor,
} from "./designActions";

/**
 * @param {object} opts
 * @param {Array} opts.variations Every design on the pane — Preview pages through them.
 * @param {Function} opts.saveDesign AuthContext's saveDesign.
 * @param {*} opts.activeBrandId
 * @param {string} [opts.creativeType]
 * @param {string} [opts.logTag] Prefix for console errors.
 */
export default function useDesignCardMenu({
  variations,
  saveDesign,
  activeBrandId,
  creativeType,
  logTag = "design",
}) {
  const router = useRouter();
  const { uploadMedia, fetchDesigns } = useAuth();
  // { variation, x, y, actions } — the actions are built in openMenu, an event
  // handler, because they close over the refs below and React won't have refs
  // read (or handed to closures) during render.
  const [menu, setMenu] = useState(null);
  const [lightbox, setLightbox] = useState(null); // { items, index }
  // Which card's Edit is saving, so a second click can't save it twice.
  const [editingId, setEditingId] = useState(null);
  // variation id → saved design id. Edit saves before it can open the editor;
  // a second Edit on the same card reopens that row rather than adding another.
  const savedIdsRef = useRef(new Map());
  // variation id → painted Lightbox item, so re-opening Preview is instant.
  const previewCacheRef = useRef(new Map());

  // Publish ▸ Social post / Ad campaign. A Magic Design goes out as its hosted
  // file; a creative has none, so its canvas + elements are painted and
  // uploaded (see PublishFlow).
  const publish = usePublishFlow();
  const publishItemFor = (v) => {
    const design = paintableDesign(v);
    return {
      name: v.name || "Design",
      url: hostedUrlOf(v),
      type: v.type === "video" ? "video" : "image",
      canvas: design.canvas,
      elements: design.elements,
      copy: v.copy,
    };
  };

  const handlePreview = async (variation) => {
    const all = variations || [];
    const missing = all.filter((v) => !previewCacheRef.current.has(v.id));
    const toastId = missing.some((v) => !isMagicVariation(v))
      ? sonner.loading("Preparing preview…")
      : null;
    try {
      await Promise.all(
        missing.map(async (v) => {
          const item = await lightboxItemFor(v);
          if (item) previewCacheRef.current.set(v.id, item);
        }),
      );
      const items = all
        .map((v) => previewCacheRef.current.get(v.id))
        .filter(Boolean);
      const index = items.findIndex((item) => item.id === variation.id);
      if (index < 0) throw new Error("Couldn't render this design.");
      setLightbox({ items, index });
      if (toastId) sonner.dismiss(toastId);
    } catch (err) {
      console.error(`❌ [${logTag}] preview failed:`, err);
      sonner.error(err?.message || "Couldn't open the preview", {
        id: toastId ?? undefined,
      });
    }
  };

  const handleDownload = async (variation) => {
    const toastId = sonner.loading("Downloading…");
    try {
      await downloadVariation(variation);
      sonner.success("Downloaded", { id: toastId });
    } catch (err) {
      console.error(`❌ [${logTag}] download failed:`, err);
      sonner.error(err?.message || "Couldn't download that design", {
        id: toastId,
      });
    }
  };

  /** Save one design to the brand's designs. Resolves to the saved row's id. */
  const saveOne = async (variation) => {
    const res = await saveDesign(
      activeBrandId,
      [variation],
      saveTypeFor(creativeType),
    );
    if (!res?.ok) throw new Error(res?.message || "Failed to save the design");
    let id = savedDesignId(res.data);
    if (id == null) {
      // The save response's shape is unconfirmed (see savedDesignId), but the
      // list is: GET /creative-designs is newest-first with a numeric `id`. So
      // the row just written is among the first few — matched by name, highest
      // id wins, since rows saved in the same second don't come back in id order.
      const recent = await fetchDesigns?.(5, 1);
      const name = variation.name || "Untitled Design";
      const match = (recent?.data || [])
        .filter((row) => row?.name === name && row?.id != null)
        .sort((a, b) => Number(b.id) - Number(a.id))[0];
      id = match?.id ?? null;
    }
    if (id != null) savedIdsRef.current.set(variation.id, id);
    return id;
  };

  const handleSaveOne = async (variation) => {
    const toastId = sonner.loading("Saving design…");
    try {
      await saveOne(variation);
      sonner.success("Saved to your designs", { id: toastId });
    } catch (err) {
      console.error(`❌ [${logTag}] save failed:`, err);
      sonner.error(err?.message || "Couldn't save the design", { id: toastId });
    }
  };

  /**
   * Open a design in the editor. The editor only opens SAVED designs
   * (/design/[id]), so a result that hasn't been saved yet is saved first.
   */
  const handleEdit = async (variation) => {
    if (editingId) return;
    const known = savedIdsRef.current.get(variation.id);
    if (known != null) {
      router.push(`/design/${known}`);
      return;
    }
    setEditingId(variation.id);
    const toastId = sonner.loading("Saving so it can open in the editor…");
    try {
      const id = await saveOne(variation);
      if (id != null) {
        sonner.success("Opening the editor…", { id: toastId });
        router.push(`/design/${id}`);
      } else {
        // Saved, but the response didn't say which row — it's at the top of
        // the designs list, so take the user there rather than nowhere.
        sonner.success("Saved — open it from your designs", { id: toastId });
        router.push("/creatives");
      }
    } catch (err) {
      console.error(`❌ [${logTag}] edit (save first) failed:`, err);
      sonner.error(err?.message || "Couldn't open this design in the editor", {
        id: toastId,
      });
    } finally {
      setEditingId(null);
    }
  };

  const handleSaveToGallery = async (variation) => {
    const toastId = sonner.loading("Saving to gallery…");
    try {
      const { ext, mime, category } = galleryMetaFor(variation);
      await saveUrlToGallery(hostedUrlOf(variation), uploadMedia, {
        filePrefix: "magic",
        ext,
        mime,
        category,
      });
      sonner.success("Saved to gallery", { id: toastId });
    } catch (err) {
      console.error(`❌ [${logTag}] save to gallery failed:`, err);
      sonner.error(err?.message || "Couldn't save to gallery", { id: toastId });
    }
  };

  const actionsFor = (variation) => {
    const url = hostedUrlOf(variation);
    return [
      { label: "Preview", icon: Eye, onClick: () => handlePreview(variation) },
      { label: "Edit", icon: Pencil, onClick: () => handleEdit(variation) },
      // Publish / Download / Copy link / Save to gallery — the shared builder,
      // so their order and icons match Magic Studio. The last two need a
      // hosted file, which only a Magic Design has.
      ...buildResultActions({
        onPublish: () => publish.openSocial(publishItemFor(variation)),
        onPublishCampaign: () => publish.openCampaign(publishItemFor(variation)),
        onDownload: () => handleDownload(variation),
        onCopyLink: url
          ? () => {
              navigator.clipboard.writeText(url);
              sonner.success("Link copied!");
            }
          : undefined,
        onSaveToGallery:
          url && uploadMedia ? () => handleSaveToGallery(variation) : undefined,
      }),
      {
        label: "Save design",
        icon: Bookmark,
        onClick: () => handleSaveOne(variation),
      },
    ];
  };

  /** The ⋯ button's onClick. Stops the click from toggling the card's selection. */
  const openMenu = (variation, event) => {
    event.stopPropagation();
    if (menu?.variation?.id === variation.id) {
      setMenu(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setMenu({
      variation,
      // 208 = the menu's w-52, so it opens under the ⋯ inside the card.
      x: rect.right - 208,
      y: rect.bottom + 6,
      actions: actionsFor(variation),
    });
  };

  const overlays =
    typeof document !== "undefined"
      ? createPortal(
          <>
            {menu && (
              <ResultActionsMenu
                x={menu.x}
                y={menu.y}
                onClose={() => setMenu(null)}
                actions={menu.actions}
              />
            )}

            {lightbox && (
              <Lightbox
                items={lightbox.items}
                index={lightbox.index}
                onIndexChange={(index) =>
                  setLightbox((lb) => lb && { ...lb, index })
                }
                onClose={() => setLightbox(null)}
                onDownload={(item) => handleDownload(item.variation)}
              />
            )}

            {publish.composers}
          </>,
          document.body,
        )
      : null;

  return {
    openMenu,
    openMenuId: menu?.variation?.id ?? null,
    editingId,
    overlays,
  };
}
