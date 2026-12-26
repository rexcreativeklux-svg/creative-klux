"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { STYLES, ASPECTS, INSPIRE_PROMPTS, MIN_WORDS, GEN_COUNT } from "./constants";
import { generateGraphics, generate3D } from "./generateGraphics";

// The Graphics and 3D tabs. Graphics take a style; 3D doesn't. Two results per
// press — each is a billed generation, so four was a lot to spend on one idea.
const GENERATORS = {
  graphics: { fn: generateGraphics, useStyle: true, useAspect: false, noun: "graphics", count: GEN_COUNT },
  "3d": { fn: generate3D, useStyle: false, useAspect: false, noun: "3D objects", count: GEN_COUNT },
};

/**
 * useMagicGenerate — owns one Magic Studio tab's state (prompt, style, optional
 * aspect, results, running flag) for the given `mode`. The transport lives
 * behind the per-mode generator, so this hook stays about state. Instantiate
 * one per mode so each tab keeps its own prompt and results.
 *
 * Runs the Graphics and 3D tabs (see generateGraphics: image AI, then an
 * on-device cut-out uploaded to the gallery). The other tabs — Images,
 * Variations, Persona — go through MagicToolTab and the Magic Studio configs.
 */
export default function useMagicGenerate(mode = "graphics") {
  const config = GENERATORS[mode] || GENERATORS.graphics;
  const { uploadMedia } = useAuth();

  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState(STYLES[0]);
  const [aspect, setAspect] = useState(ASPECTS[0]);
  const [results, setResults] = useState([]);
  const [generating, setGenerating] = useState(false);

  const wordCount = prompt.trim() ? prompt.trim().split(/\s+/).length : 0;
  const canGenerate = wordCount >= MIN_WORDS && !generating;

  const inspire = () => {
    // Vary the pick off the current value so "Inspire me" doesn't repeat itself.
    const others = INSPIRE_PROMPTS.filter((p) => p !== prompt.trim());
    const pick = others[Math.floor(Math.random() * others.length)];
    setPrompt(pick);
  };

  const generate = async () => {
    if (!canGenerate) return;
    setGenerating(true);
    try {
      const imgs = await config.fn({
        prompt: prompt.trim(),
        ...(config.useStyle ? { style: style.id } : {}),
        ...(config.useAspect ? { aspect } : {}),
        count: config.count,
        uploadMedia,
      });
      // Newest results on top, matching Canva's "most recent first".
      setResults((prev) => [...(imgs || []), ...prev]);
    } catch (e) {
      // The api layer already toasted anything the server said.
      if (!e?.response) toast.error(e?.message || `Couldn't make ${config.noun}. Try again.`);
    } finally {
      setGenerating(false);
    }
  };

  return {
    mode,
    useStyle: config.useStyle,
    useAspect: config.useAspect,
    prompt,
    setPrompt,
    style,
    setStyle,
    aspect,
    setAspect,
    results,
    generating,
    wordCount,
    canGenerate,
    inspire,
    generate,
    minWords: MIN_WORDS,
  };
}
