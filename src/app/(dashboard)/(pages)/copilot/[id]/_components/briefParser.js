/**
 * Reads the copilot's brief out of its plain-Markdown reply (guide, Nov 30):
 *
 *   - **Brand:** Harbor & Pine Coffee                 → brand kit card
 *   - **Colors:** #1F3A2E (forest green), #E8B04A     → swatches
 *   - **Font:** Manrope                               → font sample
 *   Missing from your brand kit: **tagline** — I'd suggest *"…"*   → yellow bar + Add it
 *   1. **What's the offer?**                          → a question
 *      a) 30% off every bag (recommended)            → tiles, recommended marked
 *   Reply with your answers, pick letters …           → replaced by the tiles' buttons
 *
 * Returns null when the reply is not a brief (no numbered question with at
 * least two lettered answers), so an ordinary numbered list stays Markdown.
 */

const KIT_LINE = /^[-*•]\s+\*\*(.+?):\*\*\s*(.+)$/;
const MISSING = /^Missing from your brand kit:\s*(.+)$/i;
const QUESTION = /^(\d+)[.)]\s+(.+)$/;
const OPTION = /^[-*•]?\s*([a-h])[).]\s+(.+)$/i;
const REPLY_HINT = /^Reply with your answers/i;
const REC = /\s*\((?:recommended|my pick)\)\s*/i;

const stripMd = (s) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|[^*])\*(?!\*)(.+?)\*/g, "$1$2").trim();

export function parseBrief(text) {
  if (typeof text !== "string" || !text.includes("\n")) return null;
  const out = { intro: [], kit: [], missing: [], questions: [], outro: [] };
  let q = null;

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    let m;
    if (!q && (m = line.match(KIT_LINE))) {
      out.kit.push({ label: m[1].trim(), value: m[2].trim() });
      continue;
    }
    if ((m = line.match(MISSING))) {
      // "**tagline** — I'd suggest *"Roasted Saturday."*" (one or several)
      const body = m[1];
      const sug = body.match(/["“]([^"”]+)["”]/);
      const what = stripMd(body.split(/\s+[—–-]\s+/)[0]).replace(/[.:]$/, "");
      out.missing.push({ what, suggest: sug ? sug[1].trim() : null, raw: body });
      continue;
    }
    if ((m = line.match(QUESTION))) {
      q = { n: Number(m[1]), text: stripMd(m[2]), options: [] };
      out.questions.push(q);
      continue;
    }
    if (q && (m = line.match(OPTION))) {
      const recommended = REC.test(m[2]);
      q.options.push({ key: m[1].toLowerCase(), text: m[2].replace(REC, " ").trim(), recommended });
      continue;
    }
    if (REPLY_HINT.test(line)) continue;
    if (!line) continue;
    if (q) out.outro.push(raw);
    else out.intro.push(raw);
  }

  out.questions = out.questions.filter((x) => x.options.length >= 2);
  if (!out.questions.length) return null;
  return out;
}

/** The kit as {lowercase label: value}. */
export const kitMap = (kit) => Object.fromEntries(kit.map(({ label, value }) => [label.toLowerCase(), value]));

/** "#1F3A2E (forest green), #E8B04A (gold)" → [{hex, name}] */
export const parseColors = (value = "") =>
  [...value.matchAll(/(#[0-9a-f]{3,8})\b\s*(?:\(([^)]+)\))?/gi)].map((m) => ({ hex: m[1], name: m[2] || null }));

/**
 * The reply the tiles send, in the format the copilot reads:
 * "1b (Buy 2 bags…), 3: my own words. Use your recommendation for the rest."
 */
export function answerText(questions, picks) {
  const parts = questions
    .map((q) => {
      const p = picks[q.n];
      if (!p) return null;
      if (typeof p === "object") return p.own.trim() ? `${q.n}: ${p.own.trim()}` : null;
      const opt = q.options.find((o) => o.key === p);
      return `${q.n}${p}${opt ? ` (${opt.text.replace(/\*\*/g, "")})` : ""}`;
    })
    .filter(Boolean);
  if (!parts.length) return "";
  return parts.join(", ") + (parts.length < questions.length ? ". Use your recommendation for the rest." : "");
}

const IMG = /\.(png|jpe?g|webp|gif|avif)(\?|$)/i;
const VID = /\.(mp4|webm|mov|m4v)(\?|$)/i;

/** Image and video links in a reply — the copilot returns its creatives as plain URLs. */
export function mediaIn(text = "") {
  const urls = [...new Set((text.match(/https?:\/\/[^\s)<>"'\]]+/g) || []).map((u) => u.replace(/[.,;:!?]+$/, "")))];
  return urls
    .map((url) => {
      const path = url.split("#")[0];
      return IMG.test(path) ? { url, kind: "image" } : VID.test(path) ? { url, kind: "video" } : null;
    })
    .filter(Boolean);
}
