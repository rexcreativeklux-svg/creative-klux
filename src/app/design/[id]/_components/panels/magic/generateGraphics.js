import { generateImage } from "@/(lib)/aiImageTools";
import { removeBackground } from "@/(lib)/ai-engine/tasks/removeBackground";

/**
 * Graphics and 3D for the editor's Magic panel (Graphics / 3D tabs).
 *
 * Each result is made by the image AI (Magic Studio text_to_image) as a single
 * isolated object on a plain background, then cut out on this device (the same
 * background-removal engine as Edit a Photo) and uploaded to the gallery, so it
 * drops onto the canvas as a transparent PNG. If the cut-out fails, the
 * original picture is used rather than losing the result.
 *
 * Contract (used by useMagicGenerate):
 *   input : { prompt, style?, count, uploadMedia }
 *   output: Promise<Array<{ id: string, url: string, prompt: string }>>
 */

const STYLE_WORDS = {
  none: "",
  photo: "photorealistic",
  "digital-art": "digital art",
  "3d": "3D render",
  painting: "painted",
  watercolor: "watercolor",
  anime: "anime style",
  neon: "neon glow",
  pixel: "pixel art",
  minimal: "minimal flat",
};

const uploadedUrl = (res) => {
  const pick = (o) => o?.image || o?.image_url || o?.url || o?.file_url || o?.path || null;
  return pick(res) || pick(res?.data) || null;
};

async function makeCutout(prompt, uploadMedia) {
  const url = await generateImage(prompt, "1:1");
  if (!uploadMedia) return url;
  try {
    const { blob } = await removeBackground(url);
    const res = await uploadMedia(new File([blob], "creativeklux-graphic.png", { type: "image/png" }));
    return uploadedUrl(res) || url;
  } catch {
    return url;
  }
}

async function makeMany(prompt, count, uploadMedia, original) {
  const settled = await Promise.allSettled(
    Array.from({ length: Math.max(1, Math.min(count || 1, 4)) }, () => makeCutout(prompt, uploadMedia)),
  );
  const made = settled.filter((r) => r.status === "fulfilled").map((r) => r.value);
  if (made.length === 0) {
    const reason = settled.find((r) => r.status === "rejected")?.reason;
    throw reason || new Error("Nothing came back. Try again.");
  }
  return made.map((url, i) => ({ id: `${Date.now()}-${i}`, url, prompt: original }));
}

export function generateGraphics({ prompt, style = "none", count = 2, uploadMedia } = {}) {
  const look = STYLE_WORDS[style] || "";
  return makeMany(
    `${prompt}. ${look ? `${look} ` : ""}single isolated graphic, sticker-style illustration, centred with clean edges, ` +
      "on a plain pure white background, no text, no frame, no background scenery.",
    count,
    uploadMedia,
    prompt,
  );
}

export function generate3D({ prompt, count = 2, uploadMedia } = {}) {
  return makeMany(
    `3D render of ${prompt}: glossy materials, soft studio lighting, high detail, one isolated object, centred, ` +
      "on a plain light grey background, no text, no floor clutter.",
    count,
    uploadMedia,
    prompt,
  );
}
