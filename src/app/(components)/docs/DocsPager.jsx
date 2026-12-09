"use client";

/**
 * DocsPager — the previous / next pair at the foot of an article.
 *
 * Order comes from the nav, so the pager walks a section exactly the way the
 * sidebar reads top to bottom, crossing group boundaries.
 */

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { docPath } from "@/app/(support)/documentation/docsNav";

const CARD =
  "group flex flex-1 flex-col gap-1 rounded-xl border border-gray-200 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md";

const TITLE =
  "text-sm font-bold text-gray-900 transition-colors group-hover:text-[#1447e6]";

export default function DocsPager({ previous, next }) {
  if (!previous && !next) return null;

  return (
    <nav
      aria-label="Article navigation"
      className="mt-14 flex flex-col gap-3 border-t border-gray-100 pt-8 sm:flex-row"
    >
      {previous ? (
        <Link href={docPath(previous.slug)} className={CARD}>
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            <ArrowLeft className="h-3 w-3" />
            Previous
          </span>
          <span className={TITLE}>{previous.title}</span>
        </Link>
      ) : (
        <span className="hidden flex-1 sm:block" />
      )}

      {next && (
        <Link href={docPath(next.slug)} className={`${CARD} sm:items-end sm:text-right`}>
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            Next
            <ArrowRight className="h-3 w-3" />
          </span>
          <span className={TITLE}>{next.title}</span>
        </Link>
      )}
    </nav>
  );
}
