// brandWebsiteImages.js
// ─────────────────────────────────────────────────────────────────────────────
// A brand's images are the pictures on its own website — not the creatives in
// the user's Library (backend, 2026-12-08). A brand record carries its `url` but
// no image list, so the images come from the same endpoint "From Website" uses:
//
//   POST brands/import {url} → {success, message, data:{name, …, images:[{url, alt}]}}
//
// It reads the site live (~2s), so the result is kept per URL for 30 minutes.
// No toast: the pickers show the backend's message in place.

import { useEffect, useState } from "react";
import api from "@/app/api/axios";
import { cached } from "@/(lib)/requestCache";

const BASE = "https://api.creativeklux.com/api/creativeklux-userend";

/**
 * The images on a website, as the backend found them.
 * @param {string} url
 * @returns {Promise<{images: {url: string, alt: string|null}[], message: string|null}>}
 */
export function fetchWebsiteImages(url, { fresh = false } = {}) {
  return cached(`brand-site-images|${url}`, 30 * 60_000, async () => {
    try {
      const res = await api.post(`${BASE}/brands/import`, { url });
      const body = res.data;
      const data = body?.data?.data ?? body?.data ?? {};
      if (body?.success === false || body?.status === "error") {
        throw new Error(body?.message || "Couldn't read your website");
      }
      const images = (Array.isArray(data.images) ? data.images : [])
        .map((img) => (typeof img === "string" ? { url: img, alt: null } : img))
        .filter((img) => typeof img?.url === "string" && /^https?:\/\//.test(img.url));
      return { images, message: body?.message ?? null };
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Couldn't read your website";
      throw new Error(msg);
    }
  }, { fresh });
}

/**
 * The active brand's website images.
 * @param {{url?: string}|null|undefined} brand
 * @param {{enabled?: boolean}} [opts]
 * @returns {{images: {url: string, alt: string|null}[], loading: boolean, error: string, hasUrl: boolean}}
 */
export function useBrandWebsiteImages(brand, { enabled = true } = {}) {
  const url = typeof brand?.url === "string" ? brand.url.trim() : "";
  const [state, setState] = useState({ key: "", images: [], error: "" });

  useEffect(() => {
    if (!enabled || !url) return;
    let alive = true;
    fetchWebsiteImages(url).then(
      (res) => alive && setState({ key: url, images: res.images, error: "" }),
      (err) => alive && setState({ key: url, images: [], error: err.message }),
    );
    return () => {
      alive = false;
    };
  }, [url, enabled]);

  const current = state.key === url;
  return {
    images: current ? state.images : [],
    error: current ? state.error : "",
    loading: Boolean(enabled && url && !current),
    hasUrl: Boolean(url),
  };
}
