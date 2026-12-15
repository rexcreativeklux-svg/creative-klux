"use client";

/**
 * DocsShell
 * ─────────
 * The frame every /documentation screen renders inside — the docs equivalent of
 * SupportPageShell, and deliberately a different frame from it.
 *
 * Community & Support is an escape hatch: one way in, one way out. Documentation
 * is the opposite — people arrive mid-way from a search engine and then move
 * around — so this shell carries the full apparatus:
 *
 *   • sticky header      logo, Ctrl+K search, Support, back into the app
 *   • section tabs       the top-level books (Documentation, Account & Billing)
 *   • left column        the active section's articles          (drawer on mobile)
 *   • right column       "On this page" for the current article (hidden < xl)
 *
 * The shell owns chrome and state (search open, drawer open); pages own the
 * article column and hand over `headings` so the right rail can be built without
 * the shell knowing anything about block structure.
 *
 * `fixed inset-0 overflow-y-auto` for the same reason as LegalLayout: the root
 * layout pins the body, so a page outside the dashboard scrolls its own box.
 * The sticky header and columns stick inside that box.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Code2, LifeBuoy, Menu, Search, X } from "lucide-react";
import { DOC_SECTIONS } from "@/app/(support)/documentation/docsNav";
import { SUPPORT_LINKS } from "@/app/(support)/community-and-support/supportLinks";
import DocsSidebar from "./DocsSidebar";
import DocsSearchDialog from "./DocsSearchDialog";
import DocsToc from "./DocsToc";

/** The one content width shared by the header, the tab row and the columns. */
export const DOCS_CONTAINER = "mx-auto w-full max-w-[112rem] px-5 sm:px-8 xl:px-12";

export default function DocsShell({
  activeSectionKey,
  activeSlug,
  headings = [],
  children,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const section =
    DOC_SECTIONS.find((s) => s.key === activeSectionKey) || DOC_SECTIONS[0];

  // Ctrl+K / ⌘K anywhere in the docs. Bound here rather than in the dialog so
  // the shortcut works before the dialog has ever been mounted.
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="fixed inset-0 overflow-y-auto bg-surface scroll-smooth">
      {/* ── Header ── */}
      <header className="sticky top-0 z-30 border-b border-gray-100 bg-surface/90 backdrop-blur">
        <div className={`${DOCS_CONTAINER} flex items-center gap-4 py-3.5`}>
          {/* Drawer toggle — the sidebar's only home below lg. */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open the documentation menu"
            className="-ml-1 cursor-pointer rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link
            href="/documentation"
            className="flex shrink-0 items-center gap-2.5 no-underline"
            aria-label="Creative Klux documentation home"
          >
            <img src="/logoblue.svg" alt="" className="h-7 w-7 shrink-0" />
            <span
              className="hidden text-[15px] font-semibold text-gray-900 sm:block"
              style={{ fontFamily: "Geist, sans-serif" }}
            >
              Creative Klux
            </span>
            <span className="text-sm font-semibold text-gray-400">docs</span>
          </Link>

          {/* Search trigger — a button, not an input: the real field lives in
              the dialog, so there is only ever one search box. */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="ml-auto flex w-full max-w-xs cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-400 transition-colors hover:border-blue-300 sm:ml-0"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">Search…</span>
            <kbd className="hidden shrink-0 rounded border border-gray-200 px-1.5 py-0.5 font-mono text-[10px] sm:block">
              Ctrl K
            </kbd>
          </button>

          <div className="ml-auto hidden items-center gap-2 sm:flex">
            <a
              href={SUPPORT_LINKS.apiDocs}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-500 transition-colors hover:text-gray-900"
            >
              <Code2 className="h-4 w-4" />
              API Reference
            </a>
            <Link
              href="/community-and-support"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-500 transition-colors hover:text-gray-900"
            >
              <LifeBuoy className="h-4 w-4" />
              Support
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1447e6] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0f3bbf]"
            >
              Open Creative Klux
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* ── Section tabs ── */}
        <div className={`${DOCS_CONTAINER} hide-scrollbar flex gap-1 overflow-x-auto pb-1`}>
          {DOC_SECTIONS.map((tab) => {
            const isActive = tab.key === section.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-[#1447e6] text-white"
                    : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </header>

      {/* ── Columns ── */}
      <div className={`${DOCS_CONTAINER} flex gap-10 pt-10`}>
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="hide-scrollbar sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto">
            <DocsSidebar section={section} activeSlug={activeSlug} />
          </div>
        </aside>

        <main className="min-w-0 flex-1 pb-20">{children}</main>

        <aside className="hidden w-56 shrink-0 xl:block">
          <div className="hide-scrollbar sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto">
            <DocsToc headings={headings} />
          </div>
        </aside>
      </div>

      {/* ── Footer ── */}
      <footer className={DOCS_CONTAINER}>
        <div className="flex flex-col items-center justify-between gap-2 border-t border-gray-100 py-6 text-xs text-gray-400 sm:flex-row">
          <span>© {new Date().getFullYear()} Creative Klux. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <Link href="/terms" className="transition-colors hover:text-[#1447e6]">
              Terms
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-[#1447e6]">
              Privacy
            </Link>
            <Link
              href="/community-and-support"
              className="transition-colors hover:text-[#1447e6]"
            >
              Community &amp; Support
            </Link>
          </div>
        </div>
      </footer>

      {/* ── Mobile drawer ── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-gray-950/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto bg-surface p-5">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-sm font-bold text-gray-900">{section.label}</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close the documentation menu"
                className="cursor-pointer rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <DocsSidebar
              section={section}
              activeSlug={activeSlug}
              onNavigate={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Mounted only while open, so each open starts from a blank query. */}
      {searchOpen && <DocsSearchDialog onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
