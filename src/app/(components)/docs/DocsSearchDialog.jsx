"use client";

/**
 * DocsSearchDialog — the Ctrl+K / ⌘K palette.
 *
 * Searches the pre-built index in docsNav.js (title, summary and body text of
 * every article) entirely on the client: the whole corpus ships with the page,
 * so results appear as the user types.
 *
 * DocsShell owns opening (it holds the shortcut) and mounts this only while the
 * palette is open, so every open starts from a blank query. Here: filtering,
 * ↑/↓/Enter, Escape and clicking the backdrop.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, FileText, Search } from "lucide-react";
import { docPath, searchDocs } from "@/app/(support)/documentation/docsNav";

const MAX_RESULTS = 8;

export default function DocsSearchDialog({ onClose }) {
  const router = useRouter();
  const inputRef = useRef(null);

  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  const results = useMemo(() => searchDocs(query).slice(0, MAX_RESULTS), [query]);

  // Clamped rather than corrected in an effect: a list that just shrank under
  // the cursor is a render-time fact, not a state change to schedule.
  const activeIndex = results.length ? Math.min(cursor, results.length - 1) : 0;

  useEffect(() => {
    // The input mounts with the dialog, so focus after paint.
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, []);

  const goTo = (slug) => {
    onClose();
    router.push(docPath(slug));
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.length) setCursor((activeIndex + 1) % results.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length) setCursor((activeIndex - 1 + results.length) % results.length);
      return;
    }
    if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      goTo(results[activeIndex].slug);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search the documentation"
    >
      <div
        className="absolute inset-0 bg-gray-950/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-2xl">
        {/* ── Query ── */}
        <div className="flex items-center gap-3 border-b border-gray-100 px-4">
          <Search className="h-4 w-4 shrink-0 text-gray-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              // A new query means a new list — start at the top of it.
              setCursor(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search the docs…"
            aria-label="Search the documentation"
            className="min-w-0 flex-1 bg-transparent py-4 text-sm text-gray-800 placeholder-gray-400 focus:outline-none"
          />
          <kbd className="hidden shrink-0 rounded border border-gray-200 px-1.5 py-0.5 font-mono text-[10px] text-gray-400 sm:block">
            ESC
          </kbd>
        </div>

        {/* ── Results ── */}
        <div className="max-h-[52vh] overflow-y-auto p-2">
          {!query.trim() && (
            <p className="px-3 py-6 text-center text-xs text-gray-400">
              Start typing — try &quot;brand kit&quot;, &quot;schedule a post&quot; or
              &quot;autopilot&quot;.
            </p>
          )}

          {query.trim() && !results.length && (
            <p className="px-3 py-6 text-center text-xs text-gray-400">
              Nothing matched &quot;{query.trim()}&quot;. Try a shorter phrase.
            </p>
          )}

          {results.map((result, index) => (
            <button
              key={result.slug}
              type="button"
              onClick={() => goTo(result.slug)}
              onMouseEnter={() => setCursor(index)}
              className={`flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                index === activeIndex ? "bg-blue-50" : "hover:bg-gray-50"
              }`}
            >
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-900">
                  {result.title}
                </span>
                <span className="mt-0.5 block truncate text-xs text-gray-500">
                  {result.sectionLabel} · {result.description}
                </span>
              </span>
              {index === activeIndex && (
                <CornerDownLeft className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1447e6]" />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
