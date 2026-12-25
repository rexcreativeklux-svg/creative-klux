"use client";

/**
 * Save to Drive — puts studio results and designs into a "Creative Klux"
 * folder in the Google Drive connected to the active brand.
 *
 *   POST /integrations/google-drive/save   (backend Dec 25 2026)
 *     multipart { file, name }  a design drawn in the browser, or
 *     json      { url, name }   a result we already host
 *   → { success, id, name, link, folder_link }
 *   409 { code: "drive_not_connected" } when Drive isn't connected.
 *
 * One file per request, so a big batch never runs into upload limits.
 */

import { toast } from "sonner";
import api from "@/app/api/axios";

const SAVE_URL =
  "https://api.creativeklux.com/api/creativeklux-userend/integrations/google-drive/save";

/** Thrown when the brand has no Google Drive connection. */
class DriveNotConnected extends Error {}

/**
 * Save one file.
 *
 * @param {{ name: string|((blob: Blob) => string), url?: string, load?: () => Promise<Blob> }} entry
 *   `url` for a hosted file; `load` for one made in the browser (a design).
 * @returns {Promise<{ link: ?string, folder_link: ?string }>}
 */
async function saveOne(entry) {
  try {
    if (entry.load) {
      const blob = await entry.load();
      const name = typeof entry.name === "function" ? entry.name(blob) : entry.name;
      const form = new FormData();
      form.append("file", blob, name);
      form.append("name", name);
      const { data } = await api.post(SAVE_URL, form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 180000,
      });
      return data;
    }
    const name = typeof entry.name === "function" ? entry.name(null) : entry.name;
    const { data } = await api.post(SAVE_URL, { url: entry.url, name }, { timeout: 180000 });
    return data;
  } catch (err) {
    if (err?.response?.status === 409 && err.response.data?.code === "drive_not_connected") {
      throw new DriveNotConnected(err.response.data.message);
    }
    throw new Error(err?.response?.data?.message || err?.message || "Couldn't save to Drive.");
  }
}

/**
 * Save several files, one after another, with a progress toast. Stops at the
 * first "not connected" and offers the Connections page instead.
 *
 * @param {Array} entries See saveOne.
 * @returns {Promise<{ saved: number, failed: number }>}
 */
export async function saveToDrive(entries) {
  const list = (entries || []).filter((e) => e && (e.url || e.load));
  if (list.length === 0) {
    toast.error("Nothing to save — these results have no file yet.");
    return { saved: 0, failed: 0 };
  }

  const id = toast.loading(
    list.length === 1 ? "Saving to Google Drive…" : `Saving 0 of ${list.length} to Google Drive…`,
  );
  let saved = 0;
  let failed = 0;
  let folderLink = null;
  let lastError = null;

  for (const entry of list) {
    try {
      const result = await saveOne(entry);
      saved += 1;
      folderLink = result?.folder_link || folderLink;
    } catch (err) {
      if (err instanceof DriveNotConnected) {
        toast.error("Connect Google Drive first.", {
          id,
          description: "Then Save to Drive puts your files in a Creative Klux folder.",
          action: { label: "Connect", onClick: () => (window.location.href = "/integrations") },
          duration: 10000,
        });
        return { saved, failed: list.length - saved };
      }
      failed += 1;
      lastError = err;
    }
    if (list.length > 1) {
      toast.loading(`Saving ${saved + failed} of ${list.length} to Google Drive…`, { id });
    }
  }

  const open = folderLink
    ? { action: { label: "Open folder", onClick: () => window.open(folderLink, "_blank", "noopener") } }
    : {};

  if (saved === 0) {
    toast.error(lastError?.message || "Couldn't save to Google Drive.", { id, duration: 10000 });
  } else if (failed > 0) {
    toast.warning(`Saved ${saved} to Google Drive; ${failed} couldn't be saved.`, { id, duration: 10000, ...open });
  } else {
    toast.success(
      saved === 1 ? "Saved to Google Drive" : `Saved ${saved} files to Google Drive`,
      { id, duration: 8000, ...open },
    );
  }
  return { saved, failed };
}

/** File extension from a URL, for naming. */
export function extFromUrl(url, fallback = "png") {
  const m = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(String(url || ""));
  return m ? m[1].toLowerCase() : fallback;
}
