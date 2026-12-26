"use client";

import { useCallback, useState } from "react";
import { useAuth } from "@/context/AuthContext";

/**
 * useSignatures — the Signature tool's saved signatures.
 *
 * Kept on this device for the signed-in user (localStorage, per user id), up to
 * MAX. A text signature is stored as-is; a drawn one as its small PNG data URL;
 * an uploaded image is put in the gallery first and its link stored, so a big
 * photo never lands in browser storage.
 *
 * A signature is one of:
 *   { id, kind: "text",  name, fontFamily, color }
 *   { id, kind: "image", src, name? }
 * `insertSignature` turns either into the right canvas element.
 *
 * @returns {{ signatures: object[], loading: boolean, error: string|null,
 *   canSave: boolean, save: (sig: object) => Promise<void>, remove: (id: string) => void }}
 */

const MAX = 12;
const keyFor = (userId) => `ck:signatures:${userId || "guest"}`;

const read = (key) => {
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const write = (key, list) => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch {
    return false; // storage full or blocked — the signature still went on the canvas
  }
};

const uploadedUrl = (res) => {
  const pick = (o) => o?.image || o?.image_url || o?.url || o?.file_url || o?.path || null;
  return pick(res) || pick(res?.data) || null;
};

export default function useSignatures() {
  const { user, uploadMedia } = useAuth();
  const key = keyFor(user?.id);
  // Read once per user; the initializer runs on the client only (this is a
  // client component inside the editor), so localStorage is available.
  const [state, setState] = useState(() => ({ key, list: typeof window === "undefined" ? [] : read(key) }));
  const signatures = state.key === key ? state.list : read(key);

  const save = useCallback(
    async (sig) => {
      let entry = { ...sig, id: sig.id || `sig-${Date.now()}` };
      delete entry.file;
      // An uploaded file: host it, so storage holds a link, not the picture.
      if (sig.kind === "image" && sig.file && uploadMedia) {
        const url = uploadedUrl(await uploadMedia(sig.file));
        if (url) entry = { ...entry, src: url };
      }
      // A blob: link dies with the tab — only keep it if it became a real URL.
      if (entry.kind === "image" && String(entry.src || "").startsWith("blob:")) return;
      const next = [entry, ...read(key).filter((s) => s.id !== entry.id)].slice(0, MAX);
      write(key, next);
      setState({ key, list: next });
    },
    [key, uploadMedia],
  );

  const remove = useCallback(
    (id) => {
      const next = read(key).filter((s) => s.id !== id);
      write(key, next);
      setState({ key, list: next });
    },
    [key],
  );

  return { signatures, loading: false, error: null, canSave: true, save, remove };
}
