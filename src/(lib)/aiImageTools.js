"use client";

/**
 * AI image helpers for the editors — one place that knows how to make a new
 * picture from words and how to change an existing one.
 *
 *   generateImage(prompt, ratio)   Magic Studio text_to_image
 *                                  (POST /magic-studio/generate); answers with
 *                                  the image, or a job id we poll until done.
 *   editImage(imageUrl, prompt)    Product Studio's `edit` engine
 *                                  (POST /product-studio/generate) — the same
 *                                  one as the editor's "Describe a change" bar.
 *
 * Both bill the brand's credits like any studio generation and leave a record
 * in that tool's history. Errors from the server are already toasted by the
 * api layer; these throw so the caller can stop its spinner.
 */

import { generateMagicStudio, checkGenerationStatus, pickHostedUrl } from "@/(lib)/magic-studio-api";
import { generateProductPhoto, pickGeneratedUrl, TOOL_ENUM } from "@/(lib)/product-studio-api";

const POLL_EVERY_MS = 3000;
const POLL_CEILING_MS = 4 * 60 * 1000;
const DONE = ["completed", "complete", "done", "success", "succeeded", "ready", "finished"];
const FAILED = ["failed", "error", "errored", "cancelled", "canceled"];

/** Prompts for the one-click edits. Each keeps the photo's subject and framing. */
export const EDIT_PROMPTS = {
  retouch:
    "Professionally retouch this photo: clean up dust, blemishes and stray marks, even out skin and surfaces, " +
    "sharpen fine detail and balance the colour. Keep the same subject, identity, pose, framing and background — " +
    "it must look like the same photo, only polished.",
  relight:
    "Relight this photo with soft, flattering studio lighting: lift the shadows, add a gentle key light and a " +
    "subtle rim light so the subject stands out, and keep colours natural. Do not change the subject, framing " +
    "or background content.",
};

/**
 * Make a picture from a description.
 * @param {string} prompt
 * @param {string} [ratio="1:1"] "1:1" | "4:5" | "9:16" | "16:9"
 * @returns {Promise<string>} the hosted image URL
 */
export async function generateImage(prompt, ratio = "1:1") {
  const started = await generateMagicStudio({
    tool: "text_to_image",
    prompt,
    purpose: "general",
    ratio,
    variations: 1,
  });

  const immediate = pickHostedUrl(started) || started?.urls?.[0];
  if (immediate) return immediate;

  const id = started?.generation?.id ?? started?.generation_id ?? started?.id;
  if (id == null) throw new Error("No image came back.");

  const deadline = Date.now() + POLL_CEILING_MS;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, POLL_EVERY_MS));
    const data = await checkGenerationStatus(id);
    const status = String(data?.generation?.status || "").toLowerCase();
    if (FAILED.includes(status)) {
      throw new Error(data?.generation?.error || "The image couldn't be made.");
    }
    const url = data?.urls?.[0] || pickHostedUrl(data?.generation);
    if (url && (DONE.includes(status) || !status)) return url;
  }
  throw new Error("The image is taking too long — it will appear in Magic Studio › Text to Image when it's ready.");
}

/**
 * Change an existing (hosted) picture the way the prompt says.
 * @param {string} imageUrl an http(s) URL the backend can fetch
 * @param {string} prompt
 * @returns {Promise<string>} the edited image URL
 */
export async function editImage(imageUrl, prompt) {
  const result = await generateProductPhoto({
    tool: TOOL_ENUM.photo_edit,
    image_url: imageUrl,
    prompt,
    quality: "standard",
    size: "original",
    apply_brand_style: false,
  });
  const url = pickGeneratedUrl(result);
  if (!url) throw new Error("That edit came back without an image.");
  return url;
}
