"use client";

/**
 * DocsSidebar — the article list for whichever top-level section is open.
 *
 * Structure comes straight from docsNav.js: groups, each with a heading, an icon
 * and its articles in reading order. Adding an article to the nav file is the
 * only step needed to make it appear here.
 *
 * Used twice by DocsShell — as the fixed column on desktop and inside the mobile
 * drawer — which is why `onNavigate` exists: the drawer closes itself when a
 * link is followed, the column does not.
 */

import Link from "next/link";
import { docPath } from "@/app/(support)/documentation/docsNav";

export default function DocsSidebar({ section, activeSlug, onNavigate }) {
  if (!section) return null;

  return (
    <nav aria-label={`${section.label} contents`} className="pb-10">
      {section.groups.map((group) => {
        const Icon = group.icon;

        return (
          <div key={group.title} className="mt-7 first:mt-0">
            <p className="flex items-center gap-2 px-3 text-[13px] font-bold tracking-tight text-gray-900">
              {Icon && <Icon className="h-4 w-4 text-gray-400" strokeWidth={1.8} />}
              {group.title}
            </p>

            <ul className="mt-2 space-y-0.5">
              {group.items.map((item) => {
                const isActive = item.slug === activeSlug;

                return (
                  <li key={item.slug}>
                    <Link
                      href={docPath(item.slug)}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                        isActive
                          ? "bg-blue-50 font-semibold text-[#1447e6]"
                          : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                      }`}
                    >
                      {item.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
