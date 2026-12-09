"use client";

/**
 * DocsToc — the "On this page" rail.
 *
 * Headings come from collectHeadings(article.blocks), so the list can never
 * drift from the article. The active entry is tracked with an
 * IntersectionObserver: a rootMargin that pins the trigger line just under the
 * sticky header means a heading lights up as it reaches the top of the reading
 * area, not when it first peeks in from the bottom.
 */

import { useEffect, useState } from "react";
import { List } from "lucide-react";

export default function DocsToc({ headings = [] }) {
  const [activeId, setActiveId] = useState(headings[0]?.id || "");

  useEffect(() => {
    if (!headings.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        // More than one heading can be inside the band at once; the topmost
        // visible one is the section the reader is actually in.
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible.length) setActiveId(visible[0].target.id);
      },
      // Top: clear the sticky header. Bottom: ignore the lower 65% of the
      // viewport so a heading only counts once it is near the top.
      { rootMargin: "-128px 0px -65% 0px", threshold: 0 },
    );

    headings.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [headings]);

  if (headings.length < 2) return null;

  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-gray-900">
        <List className="h-3.5 w-3.5 text-gray-400" />
        On this page
      </p>

      <ul className="mt-4 space-y-2.5 border-l border-gray-100">
        {headings.map((heading) => {
          const isActive = heading.id === activeId;
          return (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                className={`-ml-px block border-l text-[13px] leading-snug transition-colors ${
                  heading.level === 3 ? "pl-7" : "pl-4"
                } ${
                  isActive
                    ? "border-[#1447e6] font-semibold text-[#1447e6]"
                    : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
