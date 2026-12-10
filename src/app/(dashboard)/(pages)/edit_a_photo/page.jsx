"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PhotoEditor from "./_components/PhotoEditor";
import { BATCH_IMAGES_KEY } from "../product-studio/studioPresets";

// /edit_a_photo — the full-screen photo editor as a real route (was a modal on
// the Product Photos page). The image to edit arrives via ?image=<url> and the
// mode via ?mode=<mode> (defaults to "start"). Colocate editor-only files in
// this folder going forward.
function EditAPhoto() {
  const router = useRouter();
  const params = useSearchParams();
  const image = params.get("image");
  const mode = params.get("mode") || "start";
  // A Product Studio preset tile's id (product-studio/studioPresets.js) — the
  // editor opens laid out as that tile.
  const preset = params.get("preset");
  // ?batch=1 — Product Studio's Batch: every photo picked, kept in session
  // storage (a list of URLs is too long for the address bar). ?image is the
  // first of them.
  const [batchImages] = useState(() => {
    if (params.get("batch") !== "1" || typeof window === "undefined") return null;
    try {
      const list = JSON.parse(sessionStorage.getItem(BATCH_IMAGES_KEY) || "null");
      return Array.isArray(list) && list.length > 1 ? list : null;
    } catch {
      return null;
    }
  });

  return (
    <PhotoEditor
      mode={mode}
      initialImageUrl={image || null}
      initialPreset={preset || null}
      batchImages={batchImages}
      onClose={() => router.push("/product-studio")}
    />
  );
}

export default function EditAPhotoPage() {
  // useSearchParams() must sit under a Suspense boundary in the App Router.
  return (
    <Suspense fallback={null}>
      <EditAPhoto />
    </Suspense>
  );
}
