/**
 * docsInline
 * ──────────
 * The only text formatting documentation copy is allowed to carry.
 *
 * Deliberately NOT marked "use client": there is no state, no effect and no
 * browser API here, so the server can import `toPlainText` (the search index and
 * the page metadata need it) while DocsBlocks still pulls DocsText into the
 * client bundle.
 *
 * Article copy lives in plain JS strings (see (support)/documentation/articles),
 * and writers reach for three things constantly: emphasis, an inline code span
 * and a link. Rather than pull in a Markdown pipeline for that, a string may
 * contain:
 *
 *   **bold**            → <strong>
 *   `code`              → <code>
 *   [label](/route)     → next/link  (external URLs open in a new tab)
 *
 * Everything else is rendered verbatim. No HTML is ever interpreted, so copy can
 * never inject markup — which is why this is a tokeniser and not
 * dangerouslySetInnerHTML.
 */

import Link from "next/link";

/** Matches one formatted span. Capturing, so String.split keeps the delimiters. */
const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

/** Pulls label + href back out of a link token. */
const LINK = /^\[([^\]]+)\]\(([^)]+)\)$/;

const LINK_CLASS =
  "font-medium text-[#1447e6] underline decoration-blue-300 underline-offset-2 transition-colors hover:text-[#0f3bbf] hover:decoration-blue-500";

const CODE_CLASS =
  "rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[0.85em] text-gray-800";

/** A route is internal — and so uses next/link — when it starts with "/". */
const isInternal = (href) => href.startsWith("/");

/**
 * Renders one string of documentation copy. Non-strings pass straight through,
 * so a block may still hand over ready-made JSX.
 */
export function DocsText({ children }) {
  if (typeof children !== "string") return children ?? null;

  return children
    .split(TOKEN)
    .filter(Boolean)
    .map((part, index) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={index} className="font-semibold text-gray-900">
            {part.slice(2, -2)}
          </strong>
        );
      }

      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code key={index} className={CODE_CLASS}>
            {part.slice(1, -1)}
          </code>
        );
      }

      const link = part.match(LINK);
      if (link) {
        const [, label, href] = link;
        return isInternal(href) ? (
          <Link key={index} href={href} className={LINK_CLASS}>
            {label}
          </Link>
        ) : (
          <a
            key={index}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={LINK_CLASS}
          >
            {label}
          </a>
        );
      }

      return <span key={index}>{part}</span>;
    });
}

/**
 * The plain-text form of a piece of copy — formatting markers stripped.
 * Used to build the search index, where `**limits**` should match "limits".
 */
export const toPlainText = (value) =>
  typeof value === "string"
    ? value
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
    : "";
