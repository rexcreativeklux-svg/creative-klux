"use client";

/**
 * Documentation home — the overview behind the Documentation tab.
 *
 * Not an article: it is the map. Someone arriving here has not picked a topic
 * yet, so the page answers "where do I start?" (one obvious route in) and "what
 * is here?" (every group, with its articles listed rather than summarised).
 *
 * Every link is read from docsNav.js, so a new article appears here the moment
 * it is added to the nav. page.jsx next door is the server half that owns the
 * metadata — "use client" and `export const metadata` cannot share a file.
 */

import Link from "next/link";
import { ArrowRight, HelpCircle, LifeBuoy, PlayCircle } from "lucide-react";
import DocsShell from "@/app/(components)/docs/DocsShell";
import { DOC_SECTIONS, FIRST_ARTICLE, QUICK_START_SLUG, docPath } from "./docsNav";

/** The guides section — the one this page maps. */
const GUIDES = DOC_SECTIONS[0];

/** Where to go when the docs do not have the answer. */
const ESCAPE_HATCHES = [
  {
    href: "/help-center",
    icon: HelpCircle,
    title: "Help center",
    text: "Searchable answers to the questions people ask most.",
  },
  {
    href: "/help/tutorial-videos",
    icon: PlayCircle,
    title: "Video tutorials",
    text: "Watch the whole flow on screen — short walkthroughs, start to finish.",
  },
  {
    href: "/community-and-support",
    icon: LifeBuoy,
    title: "Community & support",
    text: "Search the help center, or write to a real person on the Creative Klux team.",
  },
];

export default function DocsHomeView() {
  return (
    <DocsShell activeSectionKey={GUIDES.key}>
      <div className="max-w-6xl">
        {/* ── Hero ── */}
        <section>
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1447e6]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1447e6]" />
            Documentation
          </span>

          <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-gray-900 sm:text-5xl">
            Everything Creative Klux can make, and how to make it
          </h1>

          <p className="mt-5 text-[15px] leading-7 text-gray-500">
            Step-by-step guides for every studio — designs, product shots, Magic
            Studio tools, social posts, ads and the AI that watches them. New here?
            Start with the quick start; it takes you from a new account to your first
            finished design.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href={docPath(QUICK_START_SLUG)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1447e6] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f3bbf]"
            >
              Quick start
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href={docPath(FIRST_ARTICLE.slug)}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:border-blue-300 hover:text-[#1447e6]"
            >
              {FIRST_ARTICLE.title}
            </Link>
          </div>
        </section>

        {/* ── The full map ── */}
        <section className="mt-16">
          <h2 className="text-xl font-bold tracking-tight text-gray-900">
            Browse the guides
          </h2>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {GUIDES.groups.map((group) => {
              const Icon = group.icon;

              return (
                <div
                  key={group.title}
                  className="rounded-xl border border-gray-200 bg-surface p-5"
                >
                  <p className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-gray-900">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1447e6] text-white">
                      {Icon && <Icon className="h-4 w-4" strokeWidth={1.8} />}
                    </span>
                    {group.title}
                  </p>

                  <ul className="mt-4 space-y-1.5">
                    {group.items.map((entry) => (
                      <li key={entry.slug}>
                        <Link
                          href={docPath(entry.slug)}
                          className="text-sm text-gray-500 transition-colors hover:text-[#1447e6]"
                        >
                          {entry.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── When the docs are not enough ── */}
        <section className="mt-16">
          <h2 className="text-xl font-bold tracking-tight text-gray-900">
            Not finding it here?
          </h2>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {ESCAPE_HATCHES.map((route) => {
              const Icon = route.icon;

              return (
                <Link
                  key={route.href}
                  href={route.href}
                  className="group flex gap-3 rounded-xl border border-gray-200 bg-surface p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" strokeWidth={1.8} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-gray-900 transition-colors group-hover:text-[#1447e6]">
                      {route.title}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-gray-500">
                      {route.text}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </DocsShell>
  );
}
