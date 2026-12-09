"use client";

/**
 * SupportPageShell
 * ────────────────
 * The frame /community-and-support renders inside.
 *
 * It sits deliberately OUTSIDE the dashboard shell: it is an escape hatch from
 * wherever the user got stuck, so it carries no sidebar. That leaves two ways
 * out, both in the header:
 *
 *   • the logo, top-left  → "/" (straight home)
 *   • Back, top-right     → wherever they came from
 *
 * The shell owns the header, the page background and the footer; the page owns
 * everything between them. `children` is NOT wrapped in the container, so a
 * page can run a tinted band edge to edge and still line up with the header.
 *
 * `fixed inset-0 overflow-y-auto` for the same reason as LegalLayout: the root
 * layout pins the body, so a page outside the dashboard scrolls its own box.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * The one content width shared by the header, the footer and every section.
 * 88rem — the "8xl" step past Tailwind's largest built-in (7xl = 80rem), which
 * Tailwind does not ship, so it is written out.
 */
export const SUPPORT_CONTAINER = "mx-auto w-full max-w-[88rem] px-5 sm:px-8";

/**
 * Sends the user back to where they came from.
 *
 * `router.back()` alone is not enough: the page can be opened in a new tab,
 * where there is no history and the button would do nothing. Then it goes to
 * `fallbackHref` instead.
 */
export function BackButton({ fallbackHref = "/", className = "" }) {
  const router = useRouter();

  const handleBack = () => {
    // window.history.length is 1 only on a fresh tab/window.
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    console.log("🧭 No history to go back to — falling back to", fallbackHref);
    router.push(fallbackHref);
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg text-sm font-medium text-[#1447e6] transition-colors hover:text-[#0f3bbf] ${className}`}
    >
      <ArrowLeft className="h-4 w-4" />
      Back
    </button>
  );
}

export default function SupportPageShell({ children, backFallbackHref = "/" }) {
  return (
    <div className="fixed inset-0 flex flex-col overflow-y-auto bg-surface scroll-smooth">
      {/* ── Header: logo home, Back out ── */}
      <header
        className={`${SUPPORT_CONTAINER} flex shrink-0 items-center justify-between gap-4 py-5`}
      >
        <Link
          href="/"
          className="flex items-center gap-2.5 no-underline"
          aria-label="Go to Creative Klux home"
        >
          <img src="/logoblue.svg" alt="" className="h-7 w-7 shrink-0" />
          <span
            className="text-[15px] font-semibold text-gray-900"
            style={{ fontFamily: "Geist, sans-serif" }}
          >
            Creative Klux
          </span>
        </Link>

        <BackButton fallbackHref={backFallbackHref} />
      </header>

      <main className="flex-1">{children}</main>

      {/* ── Footer ── */}
      <footer className={SUPPORT_CONTAINER}>
        <div className="mt-16 flex flex-col items-center justify-between gap-2 border-t border-gray-100 py-6 text-xs text-gray-400 sm:flex-row">
          <span>
            © {new Date().getFullYear()} Creative Klux. All rights reserved.
          </span>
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
    </div>
  );
}
