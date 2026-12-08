// creativeEngine.js
// ─────────────────────────────────────────────────────────────────────────────
// Single switch for which backend generates creatives across the whole app.
//
//   "redesign"      → POST /creatives/redesign       (Scraive templates)
//   "create-design" → POST /creatives/create-design  (same payload, no templates)
//
// Every creative flow — the AI chat, Create from URL and every Custom Creation
// form — goes through AuthContext.generateCustomCreative, which reads this flag
// and routes accordingly. Flip this one line to switch them all.
export const CREATIVE_ENGINE = "create-design";

/** Engines that build from Scraive templates (fetched before generating). */
export const usesTemplates = (engine = CREATIVE_ENGINE) => engine === "redesign";

/**
 * How many designs create-design builds when the caller doesn't say, and where
 * the "Number of versions" slider starts on Create from URL and the forms. The
 * AI chat sends the count the user asked for instead.
 */
export const DEFAULT_DESIGN_COUNT = 5;

/**
 * The most the "Number of versions" slider goes up to. Matches Magic Studio's
 * Variations slider (MAX_VARIATIONS). The AI chat is not held to it — it sends
 * whatever count the user asked for.
 */
export const MAX_DESIGN_COUNT = 30;

/**
 * create-design builds at most this many per request. A bigger count is queued:
 * generateCustomCreative sends the rest one request after another, so 10 → 4,
 * 4, 2, and each request's designs show as soon as it comes back.
 */
export const DESIGNS_PER_REQUEST = 4;
