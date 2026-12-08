/**
 * providerErrors.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Turning a model provider's raw error dump into one line a user can act on —
 * and recognising the class of failure that must NEVER be shown to them.
 *
 * A generation record that failed carries the provider's own message on `error`,
 * and it is frequently something the user can fix ("duration: Input should be
 * '5' or '10'"). Replacing that with "please try again" doesn't just lose detail,
 * it gives the wrong instruction — the same request fails the same way forever.
 *
 * Used by Product Studio's video poller and by Magic Studio.
 */

/**
 * Turn a provider's error dump into one readable line — the backend's own
 * words, only unwrapped from the JSON they arrive in.
 *
 *   fal.ai queue result error (fal-ai/kling-video): {"detail":[{"type":
 *   "literal_error","loc":["body","duration"],"msg":"Input should be '5' or
 *   '10'","input":"3", …}]}
 *     → duration: Input should be '5' or '10'
 *
 * Billing / credit failures ("You have no credits remaining…") are shown as the
 * backend sent them too (decided 2026-12-08: show what the backend says; a
 * customer-safe sentence for these is for the backend to send).
 *
 * Best-effort by design: anything it doesn't recognise comes back untouched, so
 * a change in the provider's error shape costs detail, never the message. Log
 * the raw string at the call site either way.
 *
 * @param {string} raw The recorded error, as the backend stored it.
 * @returns {string}
 */
export function readableProviderError(raw) {
  if (typeof raw !== "string" || !raw.trim()) return "";
  const text = raw.trim();

  const start = text.indexOf("{");
  if (start === -1) return text;
  try {
    const detail = JSON.parse(text.slice(start))?.detail;

    // One provider-level sentence, rather than the per-field array below. Worth
    // returning on its own: the prefix it arrives wrapped in names the vendor
    // and an internal model id, neither of which means anything to the user.
    if (typeof detail === "string" && detail.trim()) return detail.trim();

    if (!Array.isArray(detail) || detail.length === 0) return text;
    const lines = detail
      .map((entry) => {
        if (!entry?.msg) return null;
        // `loc` is the path to the offending field — its last segment is the
        // field name the user actually chose ("duration"), where the earlier
        // ones are envelope ("body").
        const field = Array.isArray(entry.loc) ? entry.loc.at(-1) : null;
        return field ? `${field}: ${entry.msg}` : entry.msg;
      })
      .filter(Boolean);
    return lines.length > 0 ? lines.join(" · ") : text;
  } catch {
    return text;
  }
}
